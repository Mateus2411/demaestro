import type { BrowserWindow } from 'electron'
import { webContents } from 'electron'
import { originAllowed } from '../shared/origins'
import { buildPageScript, normalizePageResult, PAGE_LIMITS } from '../shared/pageActions'
import type { PageActionRequest, PageRunResult } from '../shared/pageActions'
import type { AppSettings, PortalSummary } from '../shared/types'

const WRITE_ACTIONS = new Set(['click', 'fill', 'press'])

export class PageController {
  private portals = new Map<string, number>()

  constructor(
    private getMainWindow: () => BrowserWindow | null,
    private getSettings: () => AppSettings
  ) {}

  attach(portalId: string, webContentsId: number): boolean {
    if (typeof portalId !== 'string' || !portalId.trim()) return false
    const id = Number(webContentsId)
    if (!Number.isInteger(id) || id <= 0) return false
    const host = this.getMainWindow()?.webContents
    if (!host) return false
    const contents = webContents.fromId(id)
    if (!contents || contents.isDestroyed?.()) return false
    if (contents.getType() !== 'webview') return false
    if (contents.hostWebContents !== host) return false
    this.portals.set(portalId.trim(), id)
    return true
  }

  detach(portalId: string): void {
    this.portals.delete(String(portalId))
  }

  async run(portal: PortalSummary, req: PageActionRequest): Promise<PageRunResult> {
    const settings = this.getSettings()
    if (!settings.pageControlEnabled) throw new Error('controle de portal desabilitado nas configurações')

    const id = this.portals.get(req.portalId)
    if (id === undefined) throw new Error('portal não conectado ao controle de página')
    const contents = webContents.fromId(id)
    if (!contents || contents.isDestroyed?.()) {
      this.portals.delete(req.portalId)
      throw new Error('portal não conectado ao controle de página')
    }

    let origin = ''
    try {
      origin = new URL(contents.getURL()).origin
    } catch {
      origin = ''
    }
    if (!originAllowed(origin, settings.allowedOrigins)) {
      throw new Error(`origem não permitida para controle de portal: ${origin || 'desconhecida'}`)
    }

    const script = buildPageScript(req)
    const userGesture = WRITE_ACTIONS.has(req.action)
    const timeout = settings.pageActionTimeout
    let timer: ReturnType<typeof setTimeout> | undefined
    const pending = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`ação expirou após ${timeout} ms`)), timeout)
    })
    const raw = await Promise.race([
      Promise.resolve(contents.executeJavaScript(script, userGesture)),
      pending
    ]).finally(() => {
      if (timer) clearTimeout(timer)
    })

    return {
      portal: { id: portal.id, name: portal.name, url: portal.url },
      origin,
      action: req.action,
      result: normalizePageResult(raw, PAGE_LIMITS.snapshot)
    }
  }
}
