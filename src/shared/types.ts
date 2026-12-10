export type NodeType = 'terminal' | 'note' | 'portal'

export type TerminalStatus = 'starting' | 'idle' | 'running' | 'exited'

export type PresetId = 'shell' | 'claude' | 'codex' | 'gemini' | 'opencode'

export interface Preset {
  label: string
  command: string | null
  color: string
}

export const PRESETS: Record<PresetId, Preset> = {
  shell: { label: 'Shell', command: null, color: '#7dd3fc' },
  claude: { label: 'Claude Code', command: 'claude', color: '#f0a675' },
  codex: { label: 'Codex CLI', command: 'codex', color: '#a5b4fc' },
  gemini: { label: 'Gemini CLI', command: 'gemini', color: '#93c5fd' },
  opencode: { label: 'OpenCode', command: 'opencode', color: '#86efac' }
}

export const PRESET_IDS = Object.keys(PRESETS) as PresetId[]

export type ThemePresetId = 'light' | 'dark' | 'nord' | 'solarized' | 'contrast' | 'custom'

export interface CustomThemeTokens {
  base: 'light' | 'dark'
  bgCanvas: string
  surface: string
  text: string
  textSecondary: string
  border: string
}

export const DEFAULT_CUSTOM_THEME: CustomThemeTokens = {
  base: 'light',
  bgCanvas: '#ffffff',
  surface: '#ffffff',
  text: '#1d1d1f',
  textSecondary: '#6e6e73',
  border: '#e6e6e6'
}

export interface AppSettings {
  preset: ThemePresetId
  accent: string
  followSystem: boolean
  custom: CustomThemeTokens
  showGrid: boolean
  terminalFontSize: number
  defaultPreset: PresetId
  busEnabled: boolean
  allowedOrigins: string[]
  busReplyTimeout: number
  pageControlEnabled: boolean
  pageActionTimeout: number
  obsidianVaultPath: string
  startupWorkspaceId: string
  cloudUrl: string
  cloudEmail: string
  cloudToken: string
  updateUrl: string
  autoCheckEnabled: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  preset: 'light',
  accent: '#0a84ff',
  followSystem: false,
  custom: DEFAULT_CUSTOM_THEME,
  showGrid: true,
  terminalFontSize: 13,
  defaultPreset: 'shell',
  busEnabled: true,
  allowedOrigins: ['*'],
  busReplyTimeout: 10000,
  pageControlEnabled: true,
  pageActionTimeout: 5000,
  obsidianVaultPath: '',
  startupWorkspaceId: '',
  cloudUrl: '',
  cloudEmail: '',
  cloudToken: '',
  updateUrl: '',
  autoCheckEnabled: true
}

export interface Frame {
  x: number
  y: number
  w: number
  h: number
}

export interface BaseNode {
  id: string
  type: NodeType
  title: string
  frame: Frame
  z: number
}

export interface TerminalNode extends BaseNode {
  type: 'terminal'
  preset: PresetId
  cwd: string | null
  status: TerminalStatus
}

export interface NoteNode extends BaseNode {
  type: 'note'
  content: string
  stack: string | null
  mode: 'edit' | 'preview'
  vaultPath?: string | null
}

export interface PortalNode extends BaseNode {
  type: 'portal'
  url: string
}

export type CanvasNode = TerminalNode | NoteNode | PortalNode

export interface Connection {
  id: string
  from: string
  to: string
}

export interface Viewport {
  x: number
  y: number
  zoom: number
}

export interface Workspace {
  schemaVersion: 2
  id: string
  name: string
  nodes: CanvasNode[]
  connections: Connection[]
  viewport: Viewport
}

export interface AgentSummary {
  id: string
  name: string
  status: TerminalStatus
  preset: PresetId
}

export interface NoteSummary {
  id: string
  name: string
  stack: string | null
  preview: string
}

export interface PortalSummary {
  id: string
  name: string
  url: string
}

export interface ListResult {
  agents: AgentSummary[]
  notes: NoteSummary[]
  portals: PortalSummary[]
}

export interface BusMessage {
  id: string
  from: string
  to: string
  channel?: string
  text: string
  ts: number
}

export interface BusPublishInput {
  from: string
  to: string
  text: string
  channel?: string
  origin?: string
  replyTo?: string
}

export interface CliRequest {
  token: string
  terminalId: string
  command: string
  args: Record<string, unknown>
}

export interface CliResponse<T = unknown> {
  ok: boolean
  data?: T
  error?: string
}

export const MIN_NODE_W = 260
export const MIN_NODE_H = 160
export const DEFAULT_TERMINAL_W = 640
export const DEFAULT_TERMINAL_H = 420
export const DEFAULT_NOTE_W = 380
export const DEFAULT_NOTE_H = 320
export const DEFAULT_PORTAL_W = 560
export const DEFAULT_PORTAL_H = 420
