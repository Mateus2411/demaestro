import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createStore } from './store.mjs'
import { createHub } from './sse.mjs'
import { hashPassword, verifyPassword, randomToken, hashToken } from './crypto.mjs'

const BODY_LIMIT = 1024 * 1024
const RATE_LIMIT = 60
const RATE_WINDOW = 60 * 1000

function json(res, status, body) {
  if (!res.headersSent) {
    res.statusCode = status
    res.setHeader('content-type', 'application/json; charset=utf-8')
  }
  res.end(JSON.stringify(body))
}

function text(res, status, body) {
  if (!res.headersSent) {
    res.statusCode = status
    res.setHeader('content-type', 'text/plain; charset=utf-8')
  }
  res.end(body)
}

function accountKey(email) {
  return crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex')
}

function readAccounts(store) {
  return store.readJSON('accounts.json', [])
}

function writeAccounts(store, accounts) {
  store.writeJSON('accounts.json', accounts)
}

function findAccountByEmail(accounts, email) {
  const e = String(email).trim().toLowerCase()
  return accounts.find((a) => String(a.email).trim().toLowerCase() === e)
}

function findAccountByToken(accounts, token) {
  const h = hashToken(token)
  return accounts.find((a) => Array.isArray(a.tokens) && a.tokens.includes(h))
}

function parseBody(req, cb) {
  const chunks = []
  let size = 0
  let tooBig = false
  req.on('data', (c) => {
    size += c.length
    if (size > BODY_LIMIT) {
      tooBig = true
      return
    }
    if (!tooBig) chunks.push(c)
  })
  req.on('error', () => cb(new Error('bad request')))
  req.on('end', () => {
    if (tooBig) return cb(new Error('body too large'))
    const raw = Buffer.concat(chunks).toString('utf8')
    if (!raw.trim()) return cb(null, null)
    try {
      cb(null, JSON.parse(raw))
    } catch {
      cb(new Error('invalid json'))
    }
  })
}

export function createApp({ dataDir, origin }) {
  const store = createStore(dataDir)
  const hub = createHub()
  const rateMap = new Map()

  function checkRate(ip) {
    const now = Date.now()
    let entry = rateMap.get(ip)
    if (!entry || now - entry.start > RATE_WINDOW) {
      entry = { start: now, count: 0 }
      rateMap.set(ip, entry)
    }
    entry.count += 1
    return entry.count <= RATE_LIMIT
  }

  function cors(req, res) {
    const o = origin || ''
    res.setHeader('access-control-allow-origin', o || '*')
    res.setHeader('access-control-allow-methods', 'GET, POST, PUT, OPTIONS')
    res.setHeader('access-control-allow-headers', 'content-type, authorization')
    res.setHeader('vary', 'origin')
  }

  function authenticate(req) {
    const header = req.headers['authorization'] || req.headers['Authorization']
    if (typeof header !== 'string') return null
    const m = header.match(/^Bearer\s+(.+)$/i)
    if (!m) return null
    const token = m[1].trim()
    if (!token) return null
    const accounts = readAccounts(store)
    const account = findAccountByToken(accounts, token)
    if (!account) return null
    return { account, token, accounts }
  }

  const server = http.createServer((req, res) => {
    cors(req, res)
    const ip = req.socket?.remoteAddress || 'unknown'
    if (!checkRate(ip)) {
      res.statusCode = 429
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ ok: false, error: 'muitas requisições' }))
      return
    }

    const urlPath = (req.url || '').split('?')[0]

    if (req.method === 'OPTIONS') {
      res.statusCode = 204
      res.end()
      return
    }

    if (req.method === 'GET' && urlPath === '/api/health') {
      json(res, 200, { ok: true, status: 'ok' })
      return
    }

    // register
    if (req.method === 'POST' && urlPath === '/api/register') {
      parseBody(req, (err, body) => {
        if (err) {
          const status = err.message === 'body too large' ? 413 : 400
          json(res, status, { ok: false, error: err.message === 'body too large' ? 'corpo muito grande' : 'json inválido' })
          return
        }
        const email = body && typeof body.email === 'string' ? body.email.trim() : ''
        const password = body && typeof body.password === 'string' ? body.password : ''
        if (!email || !password) {
          json(res, 400, { ok: false, error: 'e-mail e senha são obrigatórios' })
          return
        }
        const accounts = readAccounts(store)
        if (findAccountByEmail(accounts, email)) {
          json(res, 409, { ok: false, error: 'conta já existe' })
          return
        }
        const { salt, hash } = hashPassword(password)
        const token = randomToken()
        const account = {
          email: email.trim().toLowerCase(),
          passwordSalt: salt,
          passwordHash: hash,
          tokens: [hashToken(token)],
          createdAt: new Date().toISOString()
        }
        accounts.push(account)
        writeAccounts(store, accounts)
        json(res, 200, { ok: true, token, email: account.email })
      })
      return
    }

    // login
    if (req.method === 'POST' && urlPath === '/api/login') {
      parseBody(req, (err, body) => {
        if (err) {
          const status = err.message === 'body too large' ? 413 : 400
          json(res, status, { ok: false, error: err.message === 'body too large' ? 'corpo muito grande' : 'json inválido' })
          return
        }
        const email = body && typeof body.email === 'string' ? body.email.trim() : ''
        const password = body && typeof body.password === 'string' ? body.password : ''
        const accounts = readAccounts(store)
        const account = findAccountByEmail(accounts, email)
        if (!account || !verifyPassword(password, account.passwordSalt, account.passwordHash)) {
          json(res, 401, { ok: false, error: 'e-mail ou senha inválidos' })
          return
        }
        const token = randomToken()
        account.tokens = Array.isArray(account.tokens) ? account.tokens : []
        account.tokens.push(hashToken(token))
        writeAccounts(store, accounts)
        json(res, 200, { ok: true, token, email: account.email })
      })
      return
    }

    // SSE events
    if (req.method === 'GET' && urlPath === '/api/events') {
      const auth = authenticate(req)
      if (!auth) { json(res, 401, { ok: false, error: 'não autorizado' }); return }
      const key = accountKey(auth.account.email)
      res.statusCode = 200
      res.setHeader('content-type', 'text/event-stream')
      res.setHeader('cache-control', 'no-cache')
      res.setHeader('connection', 'keep-alive')
      res.setHeader('access-control-allow-origin', origin || '*')
      try { req.socket?.setNoDelay?.(true) } catch { /* ignore */ }
      hub.subscribe(key, res)
      try { res.flushHeaders?.() } catch { /* ignore */ }
      // keep open
      return
    }

    // message relay
    if (req.method === 'POST' && urlPath === '/api/message') {
      const auth = authenticate(req)
      if (!auth) { json(res, 401, { ok: false, error: 'não autorizado' }); return }
      parseBody(req, (err, body) => {
        if (err) {
          const status = err.message === 'body too large' ? 413 : 400
          json(res, status, { ok: false, error: err.message === 'body too large' ? 'corpo muito grande' : 'json inválido' })
          return
        }
        const key = accountKey(auth.account.email)
        const event = (body && typeof body.event === 'string' && body.event.trim()) ? body.event.trim() : 'message'
        const data = body && Object.prototype.hasOwnProperty.call(body, 'data') ? body.data : body
        hub.publish(key, event, data)
        json(res, 200, { ok: true })
      })
      return
    }

    // pty input
    if (req.method === 'POST' && urlPath === '/api/pty/input') {
      const auth = authenticate(req)
      if (!auth) { json(res, 401, { ok: false, error: 'não autorizado' }); return }
      parseBody(req, (err, body) => {
        if (err) {
          const status = err.message === 'body too large' ? 413 : 400
          json(res, status, { ok: false, error: err.message === 'body too large' ? 'corpo muito grande' : 'json inválido' })
          return
        }
        const nodeId = body && typeof body.nodeId === 'string' ? body.nodeId : ''
        const data = body && Object.prototype.hasOwnProperty.call(body, 'data') ? body.data : ''
        const key = accountKey(auth.account.email)
        const payload = { nodeId, data, direction: 'input' }
        hub.publish(key, 'pty:input', payload)
        hub.publish(key, 'pty:data', payload)
        json(res, 200, { ok: true })
      })
      return
    }

    // pty output
    if (req.method === 'POST' && urlPath === '/api/pty/output') {
      const auth = authenticate(req)
      if (!auth) { json(res, 401, { ok: false, error: 'não autorizado' }); return }
      parseBody(req, (err, body) => {
        if (err) {
          const status = err.message === 'body too large' ? 413 : 400
          json(res, status, { ok: false, error: err.message === 'body too large' ? 'corpo muito grande' : 'json inválido' })
          return
        }
        const nodeId = body && typeof body.nodeId === 'string' ? body.nodeId : ''
        const data = body && Object.prototype.hasOwnProperty.call(body, 'data') ? body.data : ''
        const key = accountKey(auth.account.email)
        const payload = { nodeId, data, direction: 'output' }
        hub.publish(key, 'pty:output', payload)
        hub.publish(key, 'pty:data', payload)
        json(res, 200, { ok: true })
      })
      return
    }

    // releases (público: o app verifica antes de entrar com conta)
    if (req.method === 'GET' && urlPath === '/api/releases/latest') {
      const manifest = store.readJSON('releases/latest.json', null)
      if (!manifest) { json(res, 404, { ok: false, error: 'nenhuma versão publicada' }); return }
      json(res, 200, manifest)
      return
    }

    if (req.method === 'GET' && urlPath.startsWith('/api/releases/download/')) {
      const raw = urlPath.slice('/api/releases/download/'.length)
      let name = ''
      try { name = decodeURIComponent(raw) } catch { name = '' }
      // allowlist explícita: sem separadores, sem byte nulo/controle, sem `..`
      if (!/^[A-Za-z0-9 ._-]+\.exe$/i.test(name) || name.includes('..')) {
        json(res, 400, { ok: false, error: 'nome de arquivo inválido' })
        return
      }
      const file = path.join(store.rootDir, 'releases', name)
      let stat = null
      try { stat = fs.statSync(file) } catch { stat = null }
      if (!stat || !stat.isFile()) { json(res, 404, { ok: false, error: 'arquivo não encontrado' }); return }
      res.statusCode = 200
      res.setHeader('content-type', 'application/octet-stream')
      res.setHeader('content-length', String(stat.size))
      fs.createReadStream(file).pipe(res)
      return
    }

    // workspace/registry/settings
    const resourceMap = {
      '/api/workspace': 'workspace.json',
      '/api/registry': 'registry.json',
      '/api/settings': 'settings.json'
    }
    if (resourceMap[urlPath]) {
      const auth = authenticate(req)
      if (!auth) { json(res, 401, { ok: false, error: 'não autorizado' }); return }
      const key = accountKey(auth.account.email)
      const dir = store.accountDir(key)
      const file = `${dir}/${resourceMap[urlPath]}`
      // GET
      if (req.method === 'GET') {
        const value = store.readJSON(file, null)
        json(res, 200, value)
        return
      }
      // PUT
      if (req.method === 'PUT') {
        parseBody(req, (err, body) => {
          if (err) {
            const status = err.message === 'body too large' ? 413 : 400
            json(res, status, { ok: false, error: err.message === 'body too large' ? 'corpo muito grande' : 'json inválido' })
            return
          }
          const existing = store.readJSON(file, null)
          const revision = (existing && typeof existing.revision === 'number' ? existing.revision : 0) + 1
          const updatedAt = new Date().toISOString()
          const value = (body && typeof body === 'object' && !Array.isArray(body)) ? { ...body } : body
          if (value && typeof value === 'object' && !Array.isArray(value)) {
            value.updatedAt = updatedAt
            value.revision = revision
          }
          store.writeJSON(file, value)
          json(res, 200, value)
        })
        return
      }
      json(res, 405, { ok: false, error: 'método não permitido' })
      return
    }

    json(res, 404, { ok: false, error: 'não encontrado' })
  })

  function close() {
    try { hub.closeAll() } catch { /* ignore */ }
    try { server.closeAllConnections?.() } catch { /* ignore */ }
    return new Promise((resolve) => {
      try { server.close(() => resolve()) } catch { resolve() }
      setTimeout(resolve, 1000)
    })
  }

  return { server, close }
}

// helper to avoid import path
function pathJoin(...parts) {
  return parts.join('/').replace(/\/+/g, '/')
}