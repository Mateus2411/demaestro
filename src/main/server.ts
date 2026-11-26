import http from 'node:http'
import type { CliRequest, CliResponse } from '../shared/types'

const BODY_LIMIT = 1024 * 1024

export function startServer(
  token: string,
  handle: (r: CliRequest) => Promise<CliResponse>
): Promise<{ port: number; close(): void }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url ?? '').split('?')[0]
      if (req.method !== 'POST' || urlPath !== '/cli') {
        res.statusCode = 404
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify({ ok: false, error: 'not found' }))
        return
      }

      const chunks: Buffer[] = []
      let size = 0
      let tooBig = false

      req.on('data', (c: Buffer) => {
        size += c.length
        if (size > BODY_LIMIT) {
          tooBig = true
          if (!res.headersSent) {
            res.statusCode = 400
            res.setHeader('content-type', 'application/json')
            res.end(JSON.stringify({ ok: false, error: 'body too large' }))
          }
          req.destroy()
          return
        }
        chunks.push(c)
      })

      req.on('error', () => {
        if (!res.headersSent) {
          res.statusCode = 400
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: 'bad request' }))
        }
      })

      req.on('end', async () => {
        if (tooBig) {
          res.statusCode = 400
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: 'body too large' }))
          return
        }

        let body: any
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        } catch {
          res.statusCode = 400
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: 'invalid json' }))
          return
        }

        const cliReq = body as CliRequest
        if (!cliReq || typeof cliReq.token !== 'string' || cliReq.token !== token) {
          res.statusCode = 403
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: 'forbidden' }))
          return
        }

        try {
          const resp = await handle(cliReq)
          res.statusCode = 200
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify(resp))
        } catch (e: any) {
          res.statusCode = 400
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: e?.message ?? 'bad request' }))
        }
      })
    })

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      resolve({ port, close: () => server.close() })
    })
    server.on('error', reject)
  })
}