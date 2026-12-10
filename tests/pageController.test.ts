import { describe, it, expect, vi, beforeEach } from 'vitest'
import { webContents } from 'electron'
import { PageController } from '../src/main/pageController'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import type { AppSettings } from '../src/shared/types'
import type { PageActionRequest } from '../src/shared/pageActions'

vi.mock('electron', () => ({
  webContents: { fromId: vi.fn() }
}))

const fromId = webContents.fromId as unknown as ReturnType<typeof vi.fn>

const mainWindow = { webContents: { id: 1 } } as any
const portal = { id: 'p1', name: 'Docs', url: 'https://example.com/page' }

function makeGuest(overrides: Record<string, unknown> = {}) {
  return {
    getType: () => 'webview',
    hostWebContents: mainWindow.webContents,
    getURL: () => 'https://example.com/page',
    executeJavaScript: vi.fn().mockResolvedValue({ title: 'Ok' }),
    ...overrides
  } as any
}

function makeController(overrides: Partial<AppSettings> = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...overrides }
  return new PageController(() => mainWindow, () => settings)
}

const snapshot: PageActionRequest = { portalId: 'p1', action: 'snapshot' }

describe('PageController', () => {
  beforeEach(() => {
    fromId.mockReset()
  })

  it('attaches only webviews hosted by the main window', () => {
    const guest = makeGuest()
    const otherHost = makeGuest({ hostWebContents: { id: 2 } })
    const windowContents = makeGuest({ getType: () => 'window' })
    fromId.mockImplementation((id: number) => ({ 7: guest, 8: windowContents, 9: otherHost }[id]))

    const controller = makeController()
    expect(controller.attach('p1', 7)).toBe(true)
    expect(controller.attach('p2', 8)).toBe(false)
    expect(controller.attach('p3', 9)).toBe(false)
  })

  it('rejects a portal that is not connected', async () => {
    await expect(makeController().run(portal, snapshot)).rejects.toThrow(/conectad/i)
  })

  it('detaches a portal', async () => {
    fromId.mockReturnValue(makeGuest())
    const controller = makeController()
    expect(controller.attach('p1', 7)).toBe(true)
    controller.detach('p1')
    await expect(controller.run(portal, snapshot)).rejects.toThrow(/conectad/i)
  })

  it('rejects an origin outside the allowlist before running script', async () => {
    const guest = makeGuest()
    fromId.mockReturnValue(guest)
    const controller = makeController({ allowedOrigins: ['https://permitido.test'] })
    controller.attach('p1', 7)

    await expect(controller.run(portal, snapshot)).rejects.toThrow(/origem/i)
    expect(guest.executeJavaScript).not.toHaveBeenCalled()
  })

  it('rejects file:// origin when the allowlist is explicit', async () => {
    const guest = makeGuest({ getURL: () => 'file:///tmp/pagina.html' })
    fromId.mockReturnValue(guest)
    const controller = makeController({ allowedOrigins: ['https://permitido.test'] })
    controller.attach('p1', 7)

    await expect(controller.run(portal, snapshot)).rejects.toThrow(/origem/i)
    expect(guest.executeJavaScript).not.toHaveBeenCalled()
  })

  it('uses a user gesture only for write actions', async () => {
    const guest = makeGuest()
    fromId.mockReturnValue(guest)
    const controller = makeController({ allowedOrigins: ['*'] })
    controller.attach('p1', 7)

    const read = await controller.run(portal, snapshot)
    expect(read.result).toEqual({ title: 'Ok' })
    expect(guest.executeJavaScript).toHaveBeenLastCalledWith(expect.any(String), false)

    await controller.run(portal, { portalId: 'p1', action: 'click', selector: 'button' })
    expect(guest.executeJavaScript).toHaveBeenLastCalledWith(expect.any(String), true)
  })

  it('times out a hanging action instead of blocking the CLI', async () => {
    const guest = makeGuest({ executeJavaScript: vi.fn().mockReturnValue(new Promise(() => {})) })
    fromId.mockReturnValue(guest)
    const controller = makeController({ pageActionTimeout: 500, allowedOrigins: ['*'] })
    controller.attach('p1', 7)

    await expect(controller.run(portal, snapshot)).rejects.toThrow(/expirou/i)
  })

  it('refuses all actions when page control is disabled', async () => {
    const guest = makeGuest()
    fromId.mockReturnValue(guest)
    const controller = makeController({ pageControlEnabled: false })
    controller.attach('p1', 7)

    await expect(controller.run(portal, snapshot)).rejects.toThrow(/desabilitad/i)
    expect(guest.executeJavaScript).not.toHaveBeenCalled()
  })
})
