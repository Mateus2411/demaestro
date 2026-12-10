import { useEffect, useState } from 'react'
import { api } from './api'
import { useWorkspace } from './store'
import { applyTheme, onSystemThemeChange, useSettings } from './settings'
import { Canvas } from './canvas/Canvas'
import { Toolbar } from './canvas/Toolbar'
import { WorkspaceSidebar } from './canvas/WorkspaceSidebar'
import { ContextToolbar } from './canvas/ContextToolbar'
import { EmptyState } from './canvas/EmptyState'
import { ZoomControls } from './canvas/ZoomControls'
import { Minimap } from './canvas/Minimap'
import { SettingsDialog } from './canvas/SettingsDialog'
import { QuickActions } from './canvas/QuickActions'
import { VaultComposeDialog } from './canvas/VaultComposeDialog'
import { VaultExplorerDialog } from './canvas/VaultExplorerDialog'
import { PresetChatDialog } from './canvas/PresetChatDialog'
import { AgentAwarenessDialog } from './canvas/AgentAwarenessDialog'
import { GuideDialog } from './canvas/GuideDialog'
import { ConnectedLayersPanel } from './canvas/LayersPanel'
import { CommandPalette } from './canvas/CommandPalette'
import { portals } from './canvas/portalRegistry'
import { originAllowed } from '@shared/origins'
import { resolveStartupWorkspaceId } from '@shared/workspaces'
import { isCommandPaletteShortcut, isRenameShortcut, isSettingsShortcut, isTextEntryTarget } from '@shared/shortcuts'
import { worldFromScreen, clampZoom } from './canvas/geometry'
import { NODE_NAME_SUGGESTIONS } from '@shared/nodeNames'
import { addCanvasNode } from './canvas/createNode'
import { handleNote } from './cliHandlers/notes'
import { handleNode } from './cliHandlers/nodes'
import { handlePortal } from './cliHandlers/portals'
import { handleVault } from './cliHandlers/vault'
import { handleAwarenessControl } from './cliHandlers/awareness'
import type { StoreState } from './store'

function summarize(store: StoreState) {
  return {
    agents: store.workspace.nodes
      .filter((n) => n.type === 'terminal')
      .map((n) => ({ id: n.id, name: n.title, status: n.status, preset: n.preset })),
    notes: store.workspace.nodes
      .filter((n) => n.type === 'note')
      .map((n) => ({ id: n.id, name: n.title, stack: n.stack, preview: n.content.slice(0, 120) })),
    portals: store.workspace.nodes
      .filter((n) => n.type === 'portal')
      .map((n) => ({ id: n.id, name: n.title, url: n.url }))
  }
}

export default function App() {
  const [minimapOpen, setMinimapOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [composeOpen, setComposeOpen] = useState(false)
  const [explorerOpen, setExplorerOpen] = useState(false)
  const [editorNodeId, setEditorNodeId] = useState<string | null>(null)
  const [presetChatOpen, setPresetChatOpen] = useState(false)
  const [awarenessOpen, setAwarenessOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [layersOpen, setLayersOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const dispose = api.onTogglePalette(() => setPaletteOpen((open) => !open))
    return () => dispose()
  }, [])
  const [ready, setReady] = useState(false)
  const toggleSidebar = () => setSidebarOpen((open) => !open)

  useEffect(() => {
    const openSettings = () => setSettingsOpen(true)
    window.addEventListener('demaestro:open-settings', openSettings)
    return () => window.removeEventListener('demaestro:open-settings', openSettings)
  }, [])

  useEffect(() => {
    const openCompose = () => {
      setEditorNodeId(null)
      setComposeOpen(true)
    }
    const openNoteEditor = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail
      if (!detail?.id) return
      setEditorNodeId(detail.id)
      setComposeOpen(true)
    }
    const openPresetChat = () => setPresetChatOpen(true)
    const openAwareness = () => setAwarenessOpen(true)
    const openGuide = () => setGuideOpen(true)
    const openVaultExplorer = () => setExplorerOpen(true)
    const toggleLayers = () => setLayersOpen((open) => !open)
    const toggleMinimap = () => setMinimapOpen((open) => !open)
    const cloudConnect = () => {
      void api.cloudStatus().then((status) => {
        if (status === 'connected') return
        const cloud = useSettings.getState().settings
        void api.cloudConnect({ url: cloud.cloudUrl, token: cloud.cloudToken }).catch(() => {})
      }).catch(() => {})
    }
    const cloudSync = () => { void api.cloudSync().catch(() => {}) }
    const createFlow = () => {
      const description = window.prompt('Descreva o fluxo que a IA deve criar')
      if (!description?.trim()) return
      const preset = useSettings.getState().settings.defaultPreset
      if (preset === 'shell') {
        setPresetChatOpen(true)
        return
      }
      void api.ask(preset, `Crie um fluxo no Demaestro: ${description.trim()}`, 900).catch(() => {})
    }
    window.addEventListener('demaestro:create-flow', createFlow)
    window.addEventListener('demaestro:cloud-connect', cloudConnect)
    window.addEventListener('demaestro:cloud-sync', cloudSync)
    window.addEventListener('demaestro:toggle-sidebar', toggleSidebar)
    const createTerminal = () => { addCanvasNode('terminal') }
    const createNote = () => { addCanvasNode('note') }
    const createPortal = () => { addCanvasNode('portal') }
    window.addEventListener('demaestro:open-vault-compose', openCompose)
    window.addEventListener('demaestro:open-vault-explorer', openVaultExplorer)
    window.addEventListener('demaestro:open-note-editor', openNoteEditor)
    window.addEventListener('demaestro:open-preset-chat', openPresetChat)
    window.addEventListener('demaestro:open-awareness', openAwareness)
    window.addEventListener('demaestro:open-guide', openGuide)
    window.addEventListener('demaestro:toggle-layers', toggleLayers)
    window.addEventListener('demaestro:toggle-minimap', toggleMinimap)
    window.addEventListener('demaestro:create-terminal', createTerminal)
    window.addEventListener('demaestro:create-note', createNote)
    window.addEventListener('demaestro:create-portal', createPortal)
    return () => {
      window.removeEventListener('demaestro:open-vault-compose', openCompose)
      window.removeEventListener('demaestro:open-vault-explorer', openVaultExplorer)
      window.removeEventListener('demaestro:open-note-editor', openNoteEditor)
      window.removeEventListener('demaestro:open-preset-chat', openPresetChat)
      window.removeEventListener('demaestro:open-awareness', openAwareness)
      window.removeEventListener('demaestro:open-guide', openGuide)
      window.removeEventListener('demaestro:toggle-layers', toggleLayers)
      window.removeEventListener('demaestro:toggle-minimap', toggleMinimap)
      window.removeEventListener('demaestro:create-flow', createFlow)
      window.removeEventListener('demaestro:cloud-connect', cloudConnect)
      window.removeEventListener('demaestro:cloud-sync', cloudSync)
      window.removeEventListener('demaestro:toggle-sidebar', toggleSidebar)
      window.removeEventListener('demaestro:create-terminal', createTerminal)
      window.removeEventListener('demaestro:create-note', createNote)
      window.removeEventListener('demaestro:create-portal', createPortal)
    }
  }, [])

  useEffect(() => {
    let alive = true

    const activate = (id?: string) => {
      void Promise.all([api.loadWorkspace(id), api.workspacesLoad()]).then(([ws, registry]) => {
        if (!alive || !ws) return
        useWorkspace.getState().setWorkspace(ws)
        const record = registry.workspaces.find((item) => item.workspace.id === ws.id)
        useWorkspace.getState().setStartupNodeIds(record?.startupNodeIds ?? [])
      }).catch(() => {})
    }

    void api.workspacesLoad().then((registry) => {
      if (!alive) return
      const preferred = useSettings.getState().settings.startupWorkspaceId
      const startupId = resolveStartupWorkspaceId(registry, preferred)
      const record = registry.workspaces.find((item) => item.workspace.id === startupId)
      if (record) {
        useWorkspace.getState().setWorkspace(record.workspace)
        useWorkspace.getState().setStartupNodeIds(record.startupNodeIds)
      }
      activate(startupId)
    }).catch(() => {
      activate()
    })

    const onActivate = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail
      activate(detail?.id)
    }
    window.addEventListener('demaestro:activate-workspace', onActivate)

    void api.loadSettings().then((loaded) => {
      if (alive && loaded) {
        useSettings.getState().setSettings(loaded)
        applyTheme(loaded)
      }
    }).catch(() => {}).finally(() => {
      if (alive) setReady(true)
    })
    applyTheme(useSettings.getState().settings)
    const offSystemTheme = onSystemThemeChange(() => {
      const settings = useSettings.getState().settings
      if (!settings.followSystem) return
      applyTheme(settings)
    })
    let settingsTimer: ReturnType<typeof setTimeout> | undefined
    let settingsDirty = false
    const saveSettings = () => {
      if (!settingsDirty) return
      settingsDirty = false
      void api.saveSettings(useSettings.getState().settings).catch(() => {})
    }
    const offSettings = useSettings.subscribe((state, previous) => {
      if (state.settings === previous.settings) return
      settingsDirty = true
      applyTheme(state.settings)
      clearTimeout(settingsTimer)
      settingsTimer = setTimeout(saveSettings, 200)
    })

    const offData = api.onPtyData(({ id, data }) => {
      const terminal = document.getElementById('terminal-' + id)
      if (terminal) terminal.dispatchEvent(new CustomEvent('demaestro-data', { detail: data }))
      else window.dispatchEvent(new CustomEvent('demaestro-data:' + id, { detail: data }))
    })
    const offStatus = api.onPtyStatus(({ id, status }) => {
      useWorkspace.getState().updateNode(id, { status })
    })

    const offBus = api.onBusMessage((message) => {
      void portals.deliver(message, (origin) => originAllowed(origin, useSettings.getState().settings.allowedOrigins))
    })

    const offCli = api.onCliRequest(async ({ requestId, action, payload }) => {
      const store = useWorkspace.getState()
      try {
        let data: unknown
        if (action === 'list') data = summarize(store)
        else if (action === 'note') {
          data = await handleNote(payload.action, payload.payload, {
            store,
            sourceTerminalId: String(payload.terminalId ?? '')
          })
        } else if (action === 'portal') {
          data = await handlePortal(payload.action, payload.payload, {
            store,
            sourceTerminalId: String(payload.terminalId ?? '')
          })
        } else if (action === 'node') {
          data = await handleNode(payload.action, payload.payload, {
            store,
            sourceTerminalId: String(payload.terminalId ?? '')
          })
        } else if (action === 'vault') {
          data = await handleVault(payload.action, payload.payload, {
            store,
            setSettings: (patch) => useSettings.getState().setSettings(patch)
          })
        } else if (action === 'context') {
          let detectedAgents: Array<{ name: string; available: boolean }> = []
          try {
            detectedAgents = (await api.agentsList()).map((agent) => ({ name: agent.name, available: agent.available }))
          } catch { /* ambiente sem agentes detectáveis */ }
          let cloudStatus = ''
          try { cloudStatus = await api.cloudStatus() } catch { /* nuvem indisponível */ }
          let appVersion = ''
          try { appVersion = await api.appVersion() } catch { /* versão indisponível */ }
          data = {
            workspace: store.workspace,
            agents: store.workspace.nodes
              .filter((node) => node.type === 'terminal')
              .map((node) => ({ id: node.id, name: node.title, status: node.status, preset: node.preset })),
            settings: useSettings.getState().settings,
            detectedAgents,
            appVersion,
            platform: 'desktop',
            cloudStatus
          }
        } else if (action === 'control') {
          data = await handleAwarenessControl(payload.action, payload, {
            store,
            viewportSize: { w: window.innerWidth, h: window.innerHeight }
          })
        } else throw new Error('unknown renderer action: ' + action)
        api.sendCliResponse({ requestId, ok: true, data })
      } catch (error) {
        api.sendCliResponse({ requestId, ok: false, error: error instanceof Error ? error.message : String(error) })
      }
    })

    const onKeyDown = (event: KeyboardEvent) => {
      const store = useWorkspace.getState()
      if (isSettingsShortcut(event)) {
        event.preventDefault()
        setSettingsOpen((open) => !open)
        return
      }
      if (isTextEntryTarget(event.target)) return
      if (isCommandPaletteShortcut(event)) {
        event.preventDefault()
        setPaletteOpen((open) => !open)
        return
      }
      if (event.ctrlKey && (event.key === '=' || event.key === '+')) {
        event.preventDefault()
        const vp = useWorkspace.getState().workspace.viewport
        const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
        const world = worldFromScreen(center, vp)
        const newZoom = clampZoom(vp.zoom * 1.25)
        useWorkspace.getState().setViewport({ x: center.x - world.x * newZoom, y: center.y - world.y * newZoom, zoom: newZoom })
        return
      }
      if (event.ctrlKey && event.key === '-') {
        event.preventDefault()
        const vp = useWorkspace.getState().workspace.viewport
        const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
        const world = worldFromScreen(center, vp)
        const newZoom = clampZoom(vp.zoom / 1.25)
        useWorkspace.getState().setViewport({ x: center.x - world.x * newZoom, y: center.y - world.y * newZoom, zoom: newZoom })
        return
      }
      if (isRenameShortcut(event)) {
        if (!store.selectedId) return
        event.preventDefault()
        window.dispatchEvent(new CustomEvent('demaestro:rename-node'))
        return
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (!store.selectedId) return
        event.preventDefault()
        store.removeNode(store.selectedId)
        store.select(null)
      } else if (event.ctrlKey && event.key === '0') {
        event.preventDefault()
        store.setViewport({ x: 0, y: 0, zoom: 1 })
      } else if (event.ctrlKey && event.key.toLowerCase() === 'n') {
        event.preventDefault()
        addCanvasNode('terminal')
      }
    }
    const flush = () => {
      void api.saveWorkspace(useWorkspace.getState().workspace)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('beforeunload', flush)

    let timer: ReturnType<typeof setTimeout> | undefined
    const unsubscribe = useWorkspace.subscribe(() => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        void api.saveWorkspace(useWorkspace.getState().workspace)
      }, 800)
    })

    return () => {
      alive = false
      window.removeEventListener('demaestro:activate-workspace', onActivate)
      offData()
      offStatus()
      offCli()
      offBus()
      offSettings()
      offSystemTheme()
      clearTimeout(settingsTimer)
      saveSettings()
      unsubscribe()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('beforeunload', flush)
      clearTimeout(timer)
    }
  }, [])

  if (!ready) return null

  return (
    <div className={`app${sidebarOpen ? '' : ' sidebar-hidden'}`}>
      <WorkspaceSidebar open={sidebarOpen} onToggle={toggleSidebar} />
      <Toolbar />
      <ContextToolbar />
      <QuickActions />
      <Canvas />
      <EmptyState />
      <div className="controls-dock">
        <Minimap visible={minimapOpen} />
        <ZoomControls
          minimapOpen={minimapOpen}
          onToggleMinimap={() => setMinimapOpen((open) => !open)}
          layersOpen={layersOpen}
          onToggleLayers={() => setLayersOpen((open) => !open)}
        />
      </div>
      <ConnectedLayersPanel open={layersOpen} onClose={() => setLayersOpen(false)} />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <VaultComposeDialog
        open={composeOpen}
        nodeId={editorNodeId}
        onClose={() => {
          setComposeOpen(false)
          setEditorNodeId(null)
        }}
      />
      <VaultExplorerDialog
        open={explorerOpen}
        onClose={() => setExplorerOpen(false)}
      />
      <PresetChatDialog open={presetChatOpen} onClose={() => setPresetChatOpen(false)} />
      <AgentAwarenessDialog open={awarenessOpen} onClose={() => setAwarenessOpen(false)} />
      <GuideDialog
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onOpenSettings={() => {
          setGuideOpen(false)
          setSettingsOpen(true)
        }}
      />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <datalist id="demaestro-node-names">
        {NODE_NAME_SUGGESTIONS.map((name) => <option key={name} value={name} />)}
      </datalist>
    </div>
  )
}
