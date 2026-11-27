import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CliBridge } from '../src/main/cliBridge'

function makePty(overrides: any = {}) {
  return {
    list: vi.fn().mockReturnValue([]),
    mark: vi.fn().mockReturnValue(0),
    since: vi.fn().mockReturnValue(''),
    waitForIdle: vi.fn().mockResolvedValue(''),
    write: vi.fn(),
    ...overrides
  }
}

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src', file), 'utf8')
}

describe('app ask', () => {
  it('resolve o agente, escreve o prompt e devolve a resposta sem eco', async () => {
    const pty = makePty({
      list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]),
      mark: vi.fn().mockReturnValue(1),
      since: vi.fn().mockReturnValue('\u001b[32mResposta limpa\u001b[0m'),
      waitForIdle: vi.fn().mockResolvedValue('')
    })
    const askRenderer = vi.fn().mockResolvedValue({
      agents: [{ id: 't1', name: 'Codex', status: 'idle', preset: 'codex' }], notes: [], portals: []
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    await expect(bridge.askFromApp('Codex', 'pergunta')).resolves.toBe('Resposta limpa')
    expect(pty.write).toHaveBeenCalledWith('t1', 'pergunta\r')
    expect(pty.waitForIdle).toHaveBeenCalledWith('t1', 900)
    expect(pty.mark).toHaveBeenCalledWith('t1')
  })

  it('falha com mensagem clara quando o agente não existe', async () => {
    const bridge = new CliBridge(makePty() as any, vi.fn().mockResolvedValue({ agents: [] }), '1.0.0')
    await expect(bridge.askFromApp('nope', 'oi')).rejects.toThrow(/not found/)
  })

  it('expõe a ponte do renderer ao IPC do app', () => {
    expect(source('main/index.ts')).toContain("'app:ask'")
    expect(source('preload/index.ts')).toContain("'app:ask'")
    expect(source('renderer/src/api.ts')).toContain('ask:')
  })
})
