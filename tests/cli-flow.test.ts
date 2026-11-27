import { describe, expect, it } from 'vitest'
import { parseArgv } from '../cli/omaestri.mjs'
import { CliBridge } from '../src/main/cliBridge'
import { MessageBus } from '../src/main/messageBus'
import { buildFlow } from '../src/main/flows'
import { detectAgents } from '../src/main/agents'

describe('CLI flow e agents', () => {
  it('parseia descrição do fluxo', () => {
    expect(parseArgv(['flow', 'criar', 'um', 'terminal'])).toEqual({
      command: 'flow',
      args: { description: 'criar um terminal' }
    })
  })

  it('parseia agents', () => {
    expect(parseArgv(['agents'])).toEqual({ command: 'agents', args: {} })
  })

  it('handler flow devolve ações', async () => {
    const bridge = new CliBridge({ list: () => [], write: () => {}, interrupt: () => {}, mark: () => 0, since: () => '', waitForIdle: async () => {} } as any, async () => ({}), '0.1.0', new MessageBus())
    const response = await bridge.handle({ command: 'flow', args: { description: 'terminal e nota' } } as any)
    expect(response.ok).toBe(true)
    expect((response.data as any).actions.length).toBeGreaterThan(0)
  })

  it('handler agents devolve lista', async () => {
    const bridge = new CliBridge({ list: () => [] } as any, async () => ({}), '0.1.0', new MessageBus())
    const response = await bridge.handle({ command: 'agents' } as any)
    expect(response.ok).toBe(true)
    expect(Array.isArray(response.data)).toBe(true)
  })

  it('detectAgents e buildFlow são independentes', () => {
    expect(buildFlow('terminal').actions.length).toBe(1)
    expect(Array.isArray(AGENTS_SNAPSHOT)).toBe(true)
  })
})

const AGENTS_SNAPSHOT = await detectAgents({ commands: async () => false, cache: false })
