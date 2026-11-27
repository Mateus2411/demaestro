import { describe, expect, it, vi } from 'vitest'
import { parseArgv } from '../cli/omaestri.mjs'
import { CliBridge } from '../src/main/cliBridge'
import { MessageBus } from '../src/main/messageBus'
import type { Workspace } from '../src/shared/types'

const workspace: Workspace = {
  schemaVersion: 2,
  id: 'ws-1',
  name: 'Painel',
  nodes: [
    { id: 'a1', type: 'terminal', title: 'Orquestrador', frame: { x: 0, y: 0, w: 640, h: 420 }, z: 1, preset: 'claude', cwd: null, status: 'idle' },
    { id: 'a2', type: 'terminal', title: 'Revisor', frame: { x: 700, y: 0, w: 640, h: 420 }, z: 2, preset: 'codex', cwd: null, status: 'idle' }
  ],
  connections: [{ id: 'c1', from: 'a1', to: 'a2' }],
  viewport: { x: 0, y: 0, zoom: 1 }
}

const payload = {
  workspace,
  agents: [
    { id: 'a1', name: 'Orquestrador', status: 'idle', preset: 'claude' },
    { id: 'a2', name: 'Revisor', status: 'idle', preset: 'codex' }
  ],
  settings: { busEnabled: true, pageControlEnabled: true, allowedOrigins: ['*'], cloudUrl: '', cloudEmail: '' },
  appVersion: '0.1.0',
  platform: 'win32',
  cloudStatus: 'Desconectado',
  detectedAgents: [{ name: 'Codex CLI', available: true }]
}

function makeBridge(ask: (action: string, data: any) => Promise<any> = async () => payload) {
  const pty = { list: () => [], write: vi.fn(), interrupt: vi.fn(() => true) }
  return { bridge: new CliBridge(pty as any, ask as any, '0.1.0', new MessageBus()), pty }
}

describe('CLI de consciência do agente', () => {
  it('parseia self, context e briefing', () => {
    expect(parseArgv(['self'])).toEqual({ command: 'self', args: {} })
    expect(parseArgv(['context'])).toEqual({ command: 'context', args: {} })
    expect(parseArgv(['briefing'])).toEqual({ command: 'briefing', args: {} })
  })

  it('parseia control com ação, alvo e texto', () => {
    expect(parseArgv(['control', 'focus', 'Revisor'])).toEqual({
      command: 'control',
      args: { action: 'focus', target: 'Revisor' }
    })
    expect(parseArgv(['control', 'message', 'Revisor', 'olá', 'mundo'])).toEqual({
      command: 'control',
      args: { action: 'message', target: 'Revisor', text: 'olá mundo' }
    })
  })

  it('self devolve a identidade do terminal chamador', async () => {
    const { bridge } = makeBridge()
    const response = await bridge.handle({ command: 'self', terminalId: 'a1', args: {} } as any)
    expect(response.ok).toBe(true)
    expect((response.data as any).name).toBe('Orquestrador')
    expect((response.data as any).peers.map((p: any) => p.name)).toEqual(['Revisor'])
  })

  it('context devolve contagens e permissões', async () => {
    const { bridge } = makeBridge()
    const response = await bridge.handle({ command: 'context', args: {} } as any)
    expect(response.ok).toBe(true)
    expect((response.data as any).workspace.terminals).toBe(2)
    expect((response.data as any).permissions.busEnabled).toBe(true)
  })

  it('briefing devolve texto com os comandos', async () => {
    const { bridge } = makeBridge()
    const response = await bridge.handle({ command: 'briefing', terminalId: 'a2', args: {} } as any)
    expect(response.ok).toBe(true)
    expect(String(response.data)).toContain('omaestri self')
    expect(String(response.data)).toContain('Revisor')
  })

  it('control focus usa o handler do renderer', async () => {
    const ask = vi.fn(async () => ({ id: 'a2', focused: true }))
    const { bridge } = makeBridge(ask)
    const response = await bridge.handle({ command: 'control', args: { action: 'focus', target: 'a2' } } as any)
    expect(response.ok).toBe(true)
    expect(ask).toHaveBeenCalledWith('control', expect.objectContaining({ action: 'focus', target: 'a2' }))
  })

  it('control message escreve no PTY do alvo', async () => {
    const { bridge, pty } = makeBridge()
    const response = await bridge.handle({ command: 'control', args: { action: 'message', target: 'a2', text: 'olá' } } as any)
    expect(response.ok).toBe(true)
    expect(pty.write).toHaveBeenCalledWith('a2', 'olá\r')
  })

  it('control rejeita ação desconhecida', async () => {
    const { bridge } = makeBridge()
    const response = await bridge.handle({ command: 'control', args: { action: 'voar' } } as any)
    expect(response.ok).toBe(false)
    expect(response.error).toContain('ação')
  })
})
