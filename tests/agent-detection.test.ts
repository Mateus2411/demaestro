import { describe, expect, it } from 'vitest'
import { detectAgents, clearAgentCache, AGENT_COMMANDS } from '../src/main/agents'

describe('detecção de agentes', () => {
  it('conhece os agentes esperados', () => {
    const names = AGENT_COMMANDS.map((a) => a.name)
    for (const expected of ['Claude Code', 'Codex CLI', 'OpenCode', 'Gemini CLI', 'Antigravity']) {
      expect(names, expected).toContain(expected)
    }
  })

  it('detecta pelo comando quando existe no PATH', async () => {
    const found = await detectAgents({ commands: async (command) => command === 'codex' })
    expect(found.find((a) => a.name === 'Codex CLI')?.available).toBe(true)
    expect(found.find((a) => a.name === 'Gemini CLI')?.available).toBe(false)
  })

  it('cache evita nova verificação', async () => {
    clearAgentCache()
    const first = await detectAgents()
    const second = await detectAgents()
    expect(first).toEqual(second)
    expect(first).toHaveLength(AGENT_COMMANDS.length)
  })
})
