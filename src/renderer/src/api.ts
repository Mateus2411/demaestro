import type { AppSettings, BusMessage, BusPublishInput, CliResponse, PresetId, TerminalStatus, Workspace } from '@shared/types'
import type { WorkspaceRegistry } from '@shared/workspaces'
import type { UpdateState } from '@shared/updates'

export interface VaultNote {
  path: string
  title: string
  preview: string
  modified: number
}

export interface VaultStatus {
  connected: boolean
  path: string
  vault: boolean
  noteCount: number
}

interface Bridge {
  loadWorkspace(id?: string): Promise<Workspace>
  saveWorkspace(ws: Workspace): Promise<void>
  workspacesLoad(): Promise<WorkspaceRegistry>
  workspacesSave(registry: WorkspaceRegistry): Promise<void>
  loadSettings(): Promise<AppSettings>
  saveSettings(settings: AppSettings): Promise<void>
  ptyCreate(o: { id: string; preset: PresetId; cwd: string | null; cols: number; rows: number }): Promise<void>
  ptyWrite(id: string, data: string): Promise<void>
  ptyResize(id: string, cols: number, rows: number): Promise<void>
  ptyKill(id: string): Promise<void>
  onPtyData(cb: (e: { id: string; data: string }) => void): () => void
  onPtyStatus(cb: (e: { id: string; status: TerminalStatus }) => void): () => void
  onCliRequest(cb: (e: { requestId: string; action: string; payload: any }) => void): () => void
  sendCliResponse(e: CliResponse & { requestId: string }): void
  busPreload(): Promise<string>
  busPublish(input: BusPublishInput): Promise<BusMessage | null>
  busSubscribe(input: { origin: string; channel: string }): Promise<boolean>
  onBusMessage(cb: (m: BusMessage) => void): () => void
  pageAttach(portalId: string, webContentsId: number): Promise<boolean>
  pageDetach(portalId: string): Promise<void>
  ask(target: string, prompt: string, wait?: number): Promise<string>
  vaultPick(): Promise<string | null>
  vaultStatus(): Promise<VaultStatus>
  vaultList(): Promise<VaultNote[]>
  vaultFolders(): Promise<string[]>
  vaultRead(relative: string): Promise<string>
  vaultWrite(relative: string, content: string): Promise<void>
  vaultSearch(query: string): Promise<VaultNote[]>
  vaultOpen(relative?: string): Promise<string>
  cloudConnect(input: { url: string; token: string }): Promise<void>
  cloudDisconnect(): Promise<void>
  cloudSync(): Promise<void>
  cloudStatus(): Promise<string>
  onCloudStatus(cb: (status: string) => void): () => void
  agentsList(): Promise<Array<{ name: string; command: string; available: boolean; path: string }>>
  appVersion(): Promise<string>
  updateState(): Promise<UpdateState | null>
  updateCheck(): Promise<UpdateState>
  updateDownload(): Promise<UpdateState>
  updateInstall(): Promise<UpdateState>
  onUpdateStatus(cb: (state: UpdateState) => void): () => void
  onTogglePalette(cb: () => void): () => void
}

const globalBridge = typeof window === 'undefined'
  ? undefined
  : (window as unknown as { demaestro: Bridge }).demaestro
const bridge = globalBridge as Bridge

export const api: Bridge = {
  loadWorkspace: (id) => bridge.loadWorkspace(id),
  saveWorkspace: (ws) => bridge.saveWorkspace(ws),
  workspacesLoad: () => bridge.workspacesLoad(),
  workspacesSave: (registry) => bridge.workspacesSave(registry),
  loadSettings: () => bridge.loadSettings(),
  saveSettings: (settings) => bridge.saveSettings(settings),
  ptyCreate: (o) => bridge.ptyCreate(o),
  ptyWrite: (id, data) => bridge.ptyWrite(id, data),
  ptyResize: (id, cols, rows) => bridge.ptyResize(id, cols, rows),
  ptyKill: (id) => bridge.ptyKill(id),
  onPtyData: (cb) => bridge.onPtyData(cb),
  onPtyStatus: (cb) => bridge.onPtyStatus(cb),
  onCliRequest: (cb) => bridge.onCliRequest(cb),
  sendCliResponse: (e) => bridge.sendCliResponse(e),
  busPreload: () => bridge.busPreload(),
  busPublish: (input) => bridge.busPublish(input),
  busSubscribe: (input) => bridge.busSubscribe(input),
  onBusMessage: (cb) => bridge.onBusMessage(cb),
  pageAttach: (portalId, webContentsId) => bridge.pageAttach(portalId, webContentsId),
  pageDetach: (portalId) => bridge.pageDetach(portalId),
  ask: (target, prompt, wait) => bridge.ask(target, prompt, wait),
  vaultPick: () => bridge.vaultPick(),
  vaultStatus: () => bridge.vaultStatus(),
  vaultList: () => bridge.vaultList(),
  vaultFolders: () => bridge.vaultFolders(),
  vaultRead: (relative) => bridge.vaultRead(relative),
  vaultWrite: (relative, content) => bridge.vaultWrite(relative, content),
  vaultSearch: (query) => bridge.vaultSearch(query),
  vaultOpen: (relative) => bridge.vaultOpen(relative),
  cloudConnect: (input) => bridge.cloudConnect(input),
  cloudDisconnect: () => bridge.cloudDisconnect(),
  cloudSync: () => bridge.cloudSync(),
  cloudStatus: () => bridge.cloudStatus(),
  onCloudStatus: (cb) => bridge.onCloudStatus(cb),
  agentsList: () => bridge.agentsList(),
  appVersion: () => bridge.appVersion(),
  updateState: () => bridge.updateState(),
  updateCheck: () => bridge.updateCheck(),
  updateDownload: () => bridge.updateDownload(),
  updateInstall: () => bridge.updateInstall(),
  onUpdateStatus: (cb) => bridge.onUpdateStatus(cb),
  onTogglePalette: (cb) => bridge.onTogglePalette(cb)
}
