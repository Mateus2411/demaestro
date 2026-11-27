import { existsSync } from 'node:fs'
import { join } from 'node:path'

export interface AgentDefinition {
  name: string
  command: string
  presets: string[]
  windowsPaths: string[]
}

export interface DetectedAgent {
  name: string
  command: string
  available: boolean
  path: string
}

export interface DetectOptions {
  commands?: (command: string) => Promise<boolean>
  roots?: string[]
  cache?: boolean
}

export const AGENT_COMMANDS: AgentDefinition[] = [
  { name: 'Claude Code', command: 'claude', presets: ['claude'], windowsPaths: ['%APPDATA%\\npm\\claude.cmd', '%LOCALAPPDATA%\\Programs\\Claude Code\\claude.cmd'] },
  { name: 'Codex CLI', command: 'codex', presets: ['codex'], windowsPaths: ['%APPDATA%\\npm\\codex.cmd', '%LOCALAPPDATA%\\Programs\\Codex\\codex.cmd'] },
  { name: 'OpenCode', command: 'opencode', presets: ['opencode'], windowsPaths: ['%APPDATA%\\npm\\opencode.cmd', '%LOCALAPPDATA%\\Programs\\OpenCode\\opencode.cmd'] },
  { name: 'Gemini CLI', command: 'gemini', presets: ['gemini'], windowsPaths: ['%APPDATA%\\npm\\gemini.cmd', '%LOCALAPPDATA%\\Programs\\Gemini\\gemini.cmd'] },
  { name: 'Antigravity', command: 'antigravity', presets: [], windowsPaths: ['%LOCALAPPDATA%\\Programs\\Antigravity\\antigravity.cmd'] }
]

function expand(value: string): string {
  return value.replace(/%([^%]+)%/g, (_m, key: string) => process.env[key] ?? '')
}

let cached: DetectedAgent[] | null = null

async function onPath(command: string): Promise<boolean> {
  const ext = process.platform === 'win32' ? '.cmd' : ''
  const probe = (path: string) => {
    if (!path) return false
    return path.split(';').some((entry) => entry && existsSync(join(entry.trim(), `${command}${ext}`)))
  }
  if (probe(process.env.PATH ?? '')) return true
  return false
}

/** Detecta agentes instalados no PATH e em locais típicos do Windows. */
export async function detectAgents(options: DetectOptions = {}): Promise<DetectedAgent[]> {
  if (options.cache !== false && !options.commands && !options.roots && cached) return cached
  const roots = options.roots ?? []
  const probe = options.commands ?? onPath
  const found: DetectedAgent[] = []
  for (const agent of AGENT_COMMANDS) {
    const inPath = await Promise.resolve(probe(agent.command))
    const explicit = agent.windowsPaths.map(expand).find((candidate) => existsSync(candidate)) ?? ''
    const extra = roots.find((root) => existsSync(join(root, `${agent.command}${process.platform === 'win32' ? '.cmd' : ''}`))) ?? ''
    found.push({
      name: agent.name,
      command: agent.command,
      available: Boolean(inPath || explicit || extra),
      path: explicit || extra || (inPath ? 'PATH' : '')
    })
  }
  if (options.cache !== false && !options.commands && !options.roots) cached = found
  return found
}

export function clearAgentCache(): void {
  cached = null
}
