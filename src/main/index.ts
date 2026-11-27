import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { join } from 'path'
import { randomBytes } from 'crypto'
import { pathToFileURL } from 'url'
import type { AppSettings, BusPublishInput, CliRequest, TerminalStatus, Workspace } from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'
import { normalizeSettings } from '../shared/settings'
import { originAllowed } from '../shared/origins'
import { PtyManager } from './pty'
import { startServer } from './server'
import { CliBridge } from './cliBridge'
import { MessageBus } from './messageBus'
import { loadWorkspace, saveWorkspace } from './workspace'
import { loadSettings, saveSettings } from './settings'
import { PageController } from './pageController'
import { ObsidianVault } from './obsidian'

let mainWindow: BrowserWindow | null = null
let pty: PtyManager
let server: { port: number; close(): void } | null = null
let bridge: CliBridge | null = null
let token = ''
let settings: AppSettings = DEFAULT_SETTINGS
const bus = new MessageBus()
const pageController = new PageController(() => mainWindow, () => settings)
const obsidian = new ObsidianVault(
  () => settings.obsidianVaultPath,
  (url) => { void shell.openExternal(url) }
)
bus.on('message', (message) => sendToRenderer('bus:message', message))
const pending = new Map<string, (value: any) => void>()

function cliDir(): string {
  return app.isPackaged ? join(process.resourcesPath, 'cli') : join(process.cwd(), 'cli')
}

function sendToRenderer(channel: string, payload: unknown) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload)
}

function askRenderer(action: string, payload: any): Promise<any> {
  const requestId = randomBytes(8).toString('hex')
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(requestId)
      reject(new Error('renderer did not answer ' + action))
    }, 30000)
    pending.set(requestId, (value) => {
      clearTimeout(timer)
      resolve(value)
    })
    sendToRenderer('cli:request', { requestId, action, payload })
  })
}

function registerIpc() {
  ipcMain.handle('workspace:load', () => loadWorkspace())
  ipcMain.handle('workspace:save', (_event, ws: Workspace) => saveWorkspace(ws))
  ipcMain.handle('settings:load', () => settings)
  ipcMain.handle('settings:save', (_event, next: AppSettings) => {
    settings = normalizeSettings(next)
    saveSettings(settings)
  })
  ipcMain.handle('bus:preload', () => pathToFileURL(join(__dirname, '../preload/webview.js')).href)

  ipcMain.handle('page:attach', (_event, portalId: unknown, webContentsId: unknown) =>
    pageController.attach(String(portalId), Number(webContentsId))
  )
  ipcMain.handle('page:detach', (_event, portalId: unknown) => pageController.detach(String(portalId)))

  ipcMain.handle('app:ask', async (_event, target: unknown, prompt: unknown, wait: unknown) => {
    if (typeof target !== 'string' || !target.trim()) throw new Error('destinatário ausente')
    if (typeof prompt !== 'string' || !prompt.trim()) throw new Error('mensagem ausente')
    if (!bridge) throw new Error('ponte de agentes indisponível')
    const requested = Number(wait)
    const timeout = Number.isFinite(requested) && requested > 0 ? Math.min(requested, 60000) : 900
    return bridge.askFromApp(target, prompt, timeout)
  })

  ipcMain.handle('vault:pick', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Escolher vault Obsidian',
      properties: ['openDirectory']
    })
    if (result.canceled || !result.filePaths.length) return null
    return result.filePaths[0]
  })
  ipcMain.handle('vault:status', () => obsidian.status())
  ipcMain.handle('vault:list', () => obsidian.list())
  ipcMain.handle('vault:read', (_event, relative: unknown) => obsidian.read(String(relative ?? '')))
  ipcMain.handle('vault:write', (_event, relative: unknown, content: unknown) => {
    obsidian.write(String(relative ?? ''), String(content ?? ''))
  })
  ipcMain.handle('vault:search', (_event, query: unknown) => obsidian.search(String(query ?? '')))
  ipcMain.handle('vault:open', (_event, relative?: unknown) =>
    obsidian.open(relative === undefined || relative === null ? undefined : String(relative))
  )

  ipcMain.handle('bus:subscribe', (_event, input: { origin?: unknown; channel?: unknown }) => {
    if (!settings.busEnabled) return false
    const channel = typeof input?.channel === 'string' ? input.channel.trim() : ''
    return Boolean(channel) && originAllowed(input?.origin, settings.allowedOrigins)
  })
  ipcMain.handle('bus:publish', (_event, input: BusPublishInput) => {
    if (!settings.busEnabled) return null
    if (!originAllowed(input?.origin, settings.allowedOrigins)) return null
    const text = String(input?.text ?? '')
    if (!text.trim()) return null
    if (input?.replyTo) return bus.reply(String(input.replyTo), text)
    try {
      return bus.publish({
        from: String(input?.from ?? 'web'),
        to: String(input?.to ?? ''),
        text,
        channel: input?.channel ? String(input.channel) : undefined
      })
    } catch {
      return null
    }
  })

  ipcMain.handle('pty:create', (_event, o: { id: string; preset: any; cwd: string | null; cols: number; rows: number }) => {
    const env: Record<string, string> = {
      ...(process.env as Record<string, string>),
      MAESTRI_TERMINAL_ID: o.id,
      MAESTRI_PORT: String(server?.port ?? ''),
      MAESTRI_TOKEN: token,
      PATH: cliDir() + ';' + (process.env.PATH ?? '')
    }
    pty.create({ ...o, env })
  })
  ipcMain.handle('pty:write', (_event, id: string, data: string) => pty.write(id, data))
  ipcMain.handle('pty:resize', (_event, id: string, cols: number, rows: number) => pty.resize(id, cols, rows))
  ipcMain.handle('pty:kill', (_event, id: string) => pty.kill(id))

  ipcMain.on('cli:response', (_event, response: { requestId: string; ok: boolean; data?: any; error?: string }) => {
    const resolve = pending.get(response.requestId)
    if (!resolve) return
    pending.delete(response.requestId)
    if (response.ok) resolve(response.data)
    else resolve(Promise.reject(new Error(response.error ?? 'renderer error')))
  })
}

function createWindow(): BrowserWindow {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 640,
    minHeight: 480,
    backgroundColor: '#0b0e13',
    title: 'Demaestro',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true
    }
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  const startUrl = process.env['ELECTRON_RENDERER_URL']
  if (startUrl) void mainWindow.loadURL(startUrl)
  else void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  return mainWindow
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() !== 'webview') return
  contents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
})

app.whenReady().then(async () => {
  token = randomBytes(24).toString('hex')
  settings = loadSettings()
  pty = new PtyManager()
  pty.on('data', (e: { id: string; data: string }) => sendToRenderer('pty:data', e))
  pty.on('status', (e: { id: string; status: TerminalStatus }) => sendToRenderer('pty:status', e))

  registerIpc()
  const cliBridge = new CliBridge(pty, askRenderer, app.getVersion(), bus, () => settings, pageController, obsidian)
  bridge = cliBridge
  server = await startServer(token, (req: CliRequest) => cliBridge.handle(req))
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  server?.close()
  pty?.killAll()
  if (process.platform !== 'darwin') app.quit()
})
