import { describe, it, expect, afterEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../server/app.mjs'

describe('cloud server', () => {
  let app: any = null
  let base = ''

  afterEach(async () => {
    if (app) await app.close()
    app = null
  })

  async function start() {
    const dir = mkdtempSync(join(tmpdir(), 'cloud-'))
    app = createApp({ dataDir: dir, origin: 'http://localhost:5173' })
    await new Promise<void>((resolve) => app.server.listen(0, resolve))
    const addr = app.server.address()
    base = `http://127.0.0.1:${addr.port}`
    return base
  }

  it('health', async () => {
    await start()
    const res = await fetch(`${base}/api/health`)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.ok).toBe(true)
  })

  it('register/login e token inválido 401', async () => {
    await start()
    const reg = await fetch(`${base}/api/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: '123456' })
    })
    expect(reg.status).toBe(200)
    const { token } = await reg.json()
    expect(typeof token).toBe('string')

    const login = await fetch(`${base}/api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: '123456' })
    })
    expect(login.status).toBe(200)

    const bad = await fetch(`${base}/api/workspace`, {
      headers: { authorization: 'Bearer token-invalido' }
    })
    expect(bad.status).toBe(401)
  })

  it('CRUD workspace com revision', async () => {
    await start()
    const reg = await fetch(`${base}/api/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: '123456' })
    })
    const { token } = await reg.json()

    const put = await fetch(`${base}/api/workspace`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ foo: 'bar' })
    })
    expect(put.status).toBe(200)
    const ws = await put.json()
    expect(ws.foo).toBe('bar')
    expect(ws.revision).toBe(1)
    expect(ws.updatedAt).toBeTruthy()

    const get = await fetch(`${base}/api/workspace`, {
      headers: { authorization: `Bearer ${token}` }
    })
    expect(get.status).toBe(200)
    expect(await get.json()).toMatchObject({ foo: 'bar', revision: 1 })

    const put2 = await fetch(`${base}/api/workspace`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ foo: 'baz' })
    })
    const ws2 = await put2.json()
    expect(ws2.revision).toBe(2)
  })

  it('relay SSE e pty', async () => {
    await start()
    const reg = await fetch(`${base}/api/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: '123456' })
    })
    const { token } = await reg.json()

    // open SSE
    const events: any[] = []
    const esRes = await fetch(`${base}/api/events`, {
      headers: { authorization: `Bearer ${token}`, accept: 'text/event-stream' }
    })
    expect(esRes.status).toBe(200)
    const reader = esRes.body!.getReader()
    const dec = new TextDecoder()
    let buf = ''
    const collect = async () => {
      while (events.length < 3) {
        const { value, done } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const parts = buf.split('\n\n')
        buf = parts.pop() || ''
        for (const p of parts) {
          if (!p.trim()) continue
          let ev = 'message'
          let data = ''
          for (const line of p.split('\n')) {
            if (line.startsWith('event:')) ev = line.slice(6).trim()
            else if (line.startsWith('data:')) data += line.slice(5).trim()
          }
          if (data) {
            try { events.push({ event: ev, data: JSON.parse(data) }) } catch { /* ignore */ }
          }
        }
      }
    }
    const collecting = collect()

    // message
    await fetch(`${base}/api/message`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ event: 'ping', data: { x: 1 } })
    })

    // pty input
    await fetch(`${base}/api/pty/input`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ nodeId: 'n1', data: 'ls\n' })
    })

    // pty output
    await fetch(`${base}/api/pty/output`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ nodeId: 'n1', data: 'ok\n' })
    })

    await collecting
    reader.cancel()

    expect(events.some((e) => e.event === 'ping')).toBe(true)
    expect(events.some((e) => e.event === 'pty:input')).toBe(true)
    expect(events.some((e) => e.event === 'pty:data')).toBe(true)
  })

  it('body limit 1MB', async () => {
    await start()
    const reg = await fetch(`${base}/api/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: '123456' })
    })
    const { token } = await reg.json()
    const big = 'a'.repeat(1024 * 1024 + 100)
    const res = await fetch(`${base}/api/workspace`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ data: big })
    })
    expect(res.status).toBe(413)
  })
})