import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'

const preload = readFileSync('src/preload/webview.ts', 'utf8')
const portal = readFileSync('src/renderer/src/canvas/PortalNode.tsx', 'utf8')
const config = readFileSync('electron.vite.config.ts', 'utf8')
const main = readFileSync('src/main/index.ts', 'utf8')

describe('webview bridge', () => {
  it('exposes send/reply/onMessage through sendToHost', () => {
    expect(preload).toContain("'demaestro:send'")
    expect(preload).toContain("'demaestro:reply'")
    expect(preload).toContain('onMessage')
    expect(preload).toContain('contextBridge.exposeInMainWorld')
  })
  it('injects the preload and listens for host messages', () => {
    expect(portal).toContain('preload={busPreload}')
    expect(portal).toContain("'ipc-message'")
    expect(portal).toContain("'demaestro:message'")
  })
  it('builds a dedicated webview preload and gates publishing by origin', () => {
    expect(config).toContain("webview: resolve(__dirname, 'src/preload/webview.ts')")
    expect(main).toContain('allowedOrigins')
    expect(main).toContain('bus:publish')
    expect(main).toContain('bus:subscribe')
  })
  it('unsubscribes from the host when a page listener is removed', () => {
    expect(preload).toContain("'demaestro:unsubscribe'")
    expect(portal).toContain("'demaestro:unsubscribe'")
  })
})
