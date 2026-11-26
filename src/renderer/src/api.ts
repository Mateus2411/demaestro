import type { AppSettings, BusMessage, BusPublishInput, CliResponse, PresetId, TerminalStatus, Workspace } from '@shared/types'

interface Bridge {
  loadWorkspace(): Promise<Workspace>
  saveWorkspace(ws: Workspace): Promise<void>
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
}

const bridge = (window as unknown as { demaestro: Bridge }).demaestro

export const api: Bridge = {
  loadWorkspace: () => bridge.loadWorkspace(),
  saveWorkspace: (ws) => bridge.saveWorkspace(ws),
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
  pageDetach: (portalId) => bridge.pageDetach(portalId)
}
