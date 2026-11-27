import { describe, expect, it } from 'vitest'
import { buildAgentIdentity, buildEnvironmentContext, buildAwarenessBriefing } from '../src/shared/agentAwareness'
import type { AgentSummary, Workspace } from '../src/shared/types'

const workspace: Workspace = {
  schemaVersion: 2,
  id: 'ws-1',
  name: 'Painel',
  nodes: [
    { id: 'a1', type: 'terminal', title: 'Orquestrador', frame: { x: 10, y: 20, w: 640, h: 420 }, z: 1, preset: 'claude', cwd: null, status: 'idle' },
    { id: 'a2', type: 'terminal', title: 'Revisor', frame: { x: 700, y: 20, w: 640, h: 420 }, z: 2, preset: 'codex', cwd: null, status: 'running' },
    { id: 'n1', type: 'note', title: 'Plano', frame: { x: 10, y: 500, w: 380, h: 320 }, z: 3, content: '', stack: null, mode: 'edit' }
  ],
  connections: [{ id: 'c1', from: 'a1', to: 'a2' }],
  viewport: { x: 0, y: 0, zoom: 1 }
}

const agents: AgentSummary[] = [
  { id: 'a1', name: 'Orquestrador', status: 'idle', preset: 'claude' },
  { id: 'a2', name: 'Revisor', status: 'running', preset: 'codex' }
]

describe('consciência do agente', () => {
  it('identifica o terminal atual e os outros agentes sem incluir a si mesmo', () => {
    const identity = buildAgentIdentity({ terminalId: 'a1', workspace, agents })
    expect(identity.id).toBe('a1')
    expect(identity.name).toBe('Orquestrador')
    expect(identity.presetLabel).toBe('Claude Code')
    expect(identity.status).toBe('idle')
    expect(identity.workspaceId).toBe('ws-1')
    expect(identity.workspaceName).toBe('Painel')
    expect(identity.nodeCount).toBe(3)
    expect(identity.connectionCount).toBe(1)
    expect(identity.peers.map((p) => p.name)).toEqual(['Revisor'])
    expect(identity.capabilities.join(' ')).toContain('omaestri')
  })

  it('usa o papel padrão e o primeiro agente quando o id não existe', () => {
    const identity = buildAgentIdentity({ terminalId: 'inexistente', workspace, agents })
    expect(identity.id).toBe('a1')
    expect(identity.role).toBe('Agente Claude Code')
  })

  it('não quebra com workspace vazio', () => {
    const empty: Workspace = { ...workspace, nodes: [], connections: [] }
    const identity = buildAgentIdentity({ terminalId: 'cli', workspace: empty, agents: [] })
    expect(identity.id).toBe('cli')
    expect(identity.name).toBe('CLI')
    expect(identity.peers).toEqual([])
  })

  it('conta os tipos de nó e lê permissões do ambiente', () => {
    const context = buildEnvironmentContext({
      workspace,
      settings: { busEnabled: true, pageControlEnabled: false, allowedOrigins: ['https://a.test'], cloudUrl: 'https://nuvem.test', cloudEmail: '' },
      detectedAgents: [{ name: 'Codex CLI', available: true }],
      appVersion: '0.1.0',
      platform: 'win32',
      cloudStatus: 'connected'
    })
    expect(context.workspace).toMatchObject({ id: 'ws-1', terminals: 2, notes: 1, portals: 0, connections: 1 })
    expect(context.permissions).toMatchObject({ busEnabled: true, pageControlEnabled: false, cloudConnected: true, cloudConfigured: true })
    expect(context.installedAgents).toEqual([{ name: 'Codex CLI', available: true }])
  })

  it('briefing traz identidade, ambiente, comandos e regra de segurança', () => {
    const identity = buildAgentIdentity({ terminalId: 'a1', workspace, agents })
    const context = buildEnvironmentContext({
      workspace,
      settings: { busEnabled: true, pageControlEnabled: true, allowedOrigins: ['*'], cloudUrl: '', cloudEmail: '' },
      detectedAgents: [],
      appVersion: '0.1.0',
      platform: 'win32'
    })
    const briefing = buildAwarenessBriefing(identity, context)
    expect(briefing).toContain('Orquestrador')
    expect(briefing).toContain('Painel')
    expect(briefing).toContain('Revisor')
    expect(briefing).toContain('omaestri self')
    expect(briefing).toContain('omaestri briefing')
    expect(briefing.toLowerCase()).toContain('segurança')
  })
})
