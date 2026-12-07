import { contextBridge, ipcRenderer } from 'electron'

type AnyFn = (...args: any[]) => void

function listener(channel: string, cb: AnyFn) {
  const handler = (_event: unknown, payload: unknown) => cb(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const bridge = {
  loadWorkspace: (id?: string) => ipcRenderer.invoke('workspace:load', id),
  saveWorkspace: (ws: unknown) => ipcRenderer.invoke('workspace:save', ws),
  workspacesLoad: () => ipcRenderer.invoke('workspaces:load'),
  workspacesSave: (registry: unknown) => ipcRenderer.invoke('workspaces:save', registry),
  loadSettings: () => ipcRenderer.invoke('settings:load'),
  saveSettings: (settings: unknown) => ipcRenderer.invoke('settings:save', settings),
  ptyCreate: (options: unknown) => ipcRenderer.invoke('pty:create', options),
  ptyWrite: (id: string, data: string) => ipcRenderer.invoke('pty:write', id, data),
  ptyResize: (id: string, cols: number, rows: number) => ipcRenderer.invoke('pty:resize', id, cols, rows),
  ptyKill: (id: string) => ipcRenderer.invoke('pty:kill', id),
  onPtyData: (cb: AnyFn) => listener('pty:data', cb),
  onPtyStatus: (cb: AnyFn) => listener('pty:status', cb),
  onCliRequest: (cb: AnyFn) => listener('cli:request', cb),
  sendCliResponse: (response: unknown) => ipcRenderer.send('cli:response', response),
  busPreload: () => ipcRenderer.invoke('bus:preload'),
  busPublish: (input: unknown) => ipcRenderer.invoke('bus:publish', input),
  busSubscribe: (input: unknown) => ipcRenderer.invoke('bus:subscribe', input),
  onBusMessage: (cb: AnyFn) => listener('bus:message', cb),
  pageAttach: (portalId: string, webContentsId: number) => ipcRenderer.invoke('page:attach', portalId, webContentsId),
  pageDetach: (portalId: string) => ipcRenderer.invoke('page:detach', portalId),
  ask: (target: string, prompt: string, wait?: number) => ipcRenderer.invoke('app:ask', target, prompt, wait),
  vaultPick: () => ipcRenderer.invoke('vault:pick'),
  vaultStatus: () => ipcRenderer.invoke('vault:status'),
  vaultList: () => ipcRenderer.invoke('vault:list'),
  vaultFolders: () => ipcRenderer.invoke('vault:folders'),
  vaultRead: (relative: string) => ipcRenderer.invoke('vault:read', relative),
  vaultWrite: (relative: string, content: string) => ipcRenderer.invoke('vault:write', relative, content),
  vaultSearch: (query: string) => ipcRenderer.invoke('vault:search', query),
  vaultOpen: (relative?: string) => ipcRenderer.invoke('vault:open', relative),
  cloudConnect: (input: unknown) => ipcRenderer.invoke('cloud:connect', input),
  cloudDisconnect: () => ipcRenderer.invoke('cloud:disconnect'),
  cloudSync: () => ipcRenderer.invoke('cloud:sync'),
  cloudStatus: () => ipcRenderer.invoke('cloud:status'),
  onCloudStatus: (cb: AnyFn) => listener('cloud:status', cb),
  agentsList: () => ipcRenderer.invoke('agents:list'),
  appVersion: () => ipcRenderer.invoke('app:version'),
  updateState: () => ipcRenderer.invoke('update:state'),
  updateCheck: () => ipcRenderer.invoke('update:check'),
  updateDownload: () => ipcRenderer.invoke('update:download'),
  updateInstall: () => ipcRenderer.invoke('update:install'),
  onUpdateStatus: (cb: AnyFn) => listener('update:status', cb),
  onTogglePalette: (cb: AnyFn) => listener('demaestro:toggle-palette', cb)
}

contextBridge.exposeInMainWorld('demaestro', bridge)
