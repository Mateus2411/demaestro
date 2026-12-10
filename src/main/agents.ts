import { existsSync } from 'node:fs'
import { join } from 'node:path'

export interface AgentDefinition {
  name: string
  command: string
  presets: string[]
  windowsPaths: string[]
  unixPaths: string[]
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
  { name: 'Claude Code', command: 'claude', presets: ['claude'], windowsPaths: ['%APPDATA%\\npm\\claude.cmd', '%LOCALAPPDATA%\\Programs\\Claude Code\\claude.cmd'], unixPaths: ['~/.local/bin/claude', '/usr/local/bin/claude', '~/.npm-global/bin/claude'] },
  { name: 'Codex CLI', command: 'codex', presets: ['codex'], windowsPaths: ['%APPDATA%\\npm\\codex.cmd', '%LOCALAPPDATA%\\Programs\\Codex\\codex.cmd'], unixPaths: ['~/.local/bin/codex', '/usr/local/bin/codex', '~/.npm-global/bin/codex'] },
  { name: 'OpenCode', command: 'opencode', presets: ['opencode'], windowsPaths: ['%APPDATA%\\npm\\opencode.cmd', '%LOCALAPPDATA%\\Programs\\OpenCode\\opencode.cmd'], unixPaths: ['~/.local/bin/opencode', '/usr/local/bin/opencode', '~/.npm-global/bin/opencode'] },
  { name: 'Gemini CLI', command: 'gemini', presets: ['gemini'], windowsPaths: ['%APPDATA%\\npm\\gemini.cmd', '%LOCALAPPDATA%\\Programs\\Gemini\\gemini.cmd'], unixPaths: ['~/.local/bin/gemini', '/usr/local/bin/gemini', '~/.npm-global/bin/gemini'] },
  { name: 'Antigravity', command: 'antigravity', presets: [], windowsPaths: ['%LOCALAPPDATA%\\Programs\\Antigravity\\antigravity.cmd'], unixPaths: ['/usr/local/bin/antigravity', '~/.local/bin/antigravity'] }
]

function expand(value: string): string {
  return value.replace(/%([^%]+)%/g, (_m, key: string) => process.env[key] ?? '')
}

let cached: DetectedAgent[] | null = null

async function onPath(command: string): Promise<boolean> {
  const ext = process.platform === 'win32' ? '.cmd' : ''
  const separator = process.platform === 'win32' ? ';' : ':'
  const probe = (path: string) => {
    if (!path) return false
    return path.split(separator).some((entry) => entry && existsSync(join(entry.trim(), `${command}${ext}`)))
  }
  if (probe(process.env.PATH ?? '')) return true
  return false
}

/** Detecta agentes instalados no PATH e em locais típicos do Windows. */
export async function detectAgents(options: DetectOptions = {}): Promise<DetectedAgent[]> {
  if (options.cache !== false && !options.commands && !options.roots && cached) return cached
  const roots = options.roots ?? []
  const probe = options.commands ?? onPath
  const paths = process.platform === 'win32' ? (a: AgentDefinition) => a.windowsPaths : (a: AgentDefinition) => a.unixPaths
  const expandPath = (value: string): string => {
    if (value.startsWith('~/')) return join(process.env.HOME ?? process.env.USERPROFILE ?? '', value.slice(2))
    return expand(value)
  }
  const found: DetectedAgent[] = []
  for (const agent of AGENT_COMMANDS) {
    const inPath = await Promise.resolve(probe(agent.command))
    const explicit = paths(agent).map(expandPath).find((candidate) => existsSync(candidate)) ?? ''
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
