import { useEffect } from 'react'
import { api } from './api'
import { useWorkspace } from './store'
import { Canvas } from './canvas/Canvas'
import { Toolbar } from './canvas/Toolbar'
import { Minimap } from './canvas/Minimap'
import { handleNote } from './cliHandlers/notes'
import { handlePortal } from './cliHandlers/portals'
import type { StoreState } from './store'
import { cryptoRandomId } from '@shared/workspace'
import { DEFAULT_TERMINAL_H, DEFAULT_TERMINAL_W, type TerminalNode } from '@shared/types'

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
  useEffect(() => {
    let alive = true
    void api.loadWorkspace().then((ws) => {
      if (alive && ws) useWorkspace.getState().setWorkspace(ws)
    })

    const offData = api.onPtyData(({ id, data }) => {
      const terminal = document.getElementById('terminal-' + id)
      if (terminal) terminal.dispatchEvent(new CustomEvent('demaestro-data', { detail: data }))
      else window.dispatchEvent(new CustomEvent('demaestro-data:' + id, { detail: data }))
    })
    const offStatus = api.onPtyStatus(({ id, status }) => {
      useWorkspace.getState().updateNode(id, { status })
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
        } else throw new Error('unknown renderer action: ' + action)
        api.sendCliResponse({ requestId, ok: true, data })
      } catch (error) {
        api.sendCliResponse({ requestId, ok: false, error: error instanceof Error ? error.message : String(error) })
      }
    })

    const onKeyDown = (event: KeyboardEvent) => {
      const store = useWorkspace.getState()
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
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
        const vp = store.workspace.viewport
        const node: TerminalNode = {
          id: cryptoRandomId(),
          type: 'terminal',
          title: 'Terminal ' + (store.workspace.nodes.filter((n) => n.type === 'terminal').length + 1),
          frame: { x: (100 - vp.x) / vp.zoom, y: (100 - vp.y) / vp.zoom, w: DEFAULT_TERMINAL_W, h: DEFAULT_TERMINAL_H },
          z: store.workspace.nodes.length,
          preset: 'shell',
          cwd: null,
          status: 'starting'
        }
        store.addNode(node)
        store.select(node.id)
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
      offData()
      offStatus()
      offCli()
      unsubscribe()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('beforeunload', flush)
      clearTimeout(timer)
    }
  }, [])

  return (
    <div className="app">
      <Toolbar />
      <Canvas />
      <Minimap />
    </div>
  )
}
