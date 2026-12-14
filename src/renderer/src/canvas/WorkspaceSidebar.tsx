import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useWorkspace } from '../store'
import { useSettings } from '../settings'
import { Icon } from './Icons'
import { BrandMark } from './BrandMark'
import { createCanvasNode } from './createNode'
import NewTerminalDialog from './NewTerminalDialog'
import SidebarCreateMenu from './SidebarCreateMenu'
import { PRESETS } from '@shared/types'
import type { PresetId } from '@shared/types'

export function sidebarBadge(count: number): string {
  return String(count)
}

interface WorkspaceSidebarProps {
  open?: boolean
  onToggle?(): void
}

interface TerminalOptions {
  title?: string
  preset?: PresetId
  cwd?: string | null
}

export function WorkspaceSidebar({ open = true, onToggle = () => {} }: WorkspaceSidebarProps) {
  const name = useWorkspace((s) => s.workspace.name)
  const count = useWorkspace((s) => s.workspace.nodes.length)
  const defaultPreset = useSettings((s) => s.settings.defaultPreset)
  const [menuOpen, setMenuOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const groupRef = useRef<HTMLDivElement | null>(null)
  const toggleRef = useRef<HTMLButtonElement | null>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])

  function addTerminal(preset: PresetId = defaultPreset, options: TerminalOptions = {}) {
    const store = useWorkspace.getState()
    const node = createCanvasNode('terminal', store.workspace.nodes, store.workspace.viewport, {
      preset,
      title: options.title ?? (preset === 'shell' ? undefined : PRESETS[preset].label),
      cwd: options.cwd ?? null
    })
    store.addNode(node)
    store.select(node.id)
    setMenuOpen(false)
  }

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (!groupRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      toggleRef.current?.focus()
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = itemRefs.current.filter((item): item is HTMLButtonElement => Boolean(item))
    if (!items.length) return
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      items[(index + 1) % items.length].focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      items[(index - 1 + items.length) % items.length].focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      items[0].focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      items[items.length - 1].focus()
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        className="sidebar-reveal"
        onClick={onToggle}
        title="Mostrar sidebar"
        aria-label="Mostrar sidebar"
      >
        <Icon name="panel" size={15} />
      </button>
    )
  }

  return (
    <aside className="workspace-sidebar" aria-label="Workspaces">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <BrandMark size={22} className="sidebar-brand-mark" />
          <span className="sidebar-brand-name">Demaestro</span>
        </div>
        <div className="sidebar-plus-group" ref={groupRef}>
          <button
            type="button"
            className="sidebar-plus"
            onClick={() => addTerminal()}
            title={`Novo terminal (${PRESETS[defaultPreset].label})`}
            aria-label="Criar terminal"
          >
            <Icon name="plus" size={14} />
          </button>
          <button
            type="button"
            className={`sidebar-plus-toggle${menuOpen ? ' open' : ''}`}
            ref={toggleRef}
            onClick={() => setMenuOpen((value) => !value)}
            title="Novo terminal com agente"
            aria-label="Novo terminal com agente"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <Icon name="chevron-down" size={11} />
          </button>
          {menuOpen && (
            <SidebarCreateMenu
              defaultPreset={defaultPreset}
              itemRefs={itemRefs}
              onKeyDown={onMenuKeyDown}
              onSelect={(preset) => addTerminal(preset)}
              onCustomize={() => { setMenuOpen(false); setDialogOpen(true) }}
            />
          )}
        </div>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-section-title">Workspace</p>
        <div className="workspace-card">
          <span className="workspace-card-icon"><Icon name="folder" size={18} /></span>
          <span className="workspace-card-info">
            <span className="workspace-name">{name}</span>
            <span className="workspace-path">Canvas local</span>
          </span>
          <span className="workspace-badge" aria-label={`${count} nós`}>{sidebarBadge(count)}</span>
        </div>
      </div>

      <div className="sidebar-spacer" />

      <div className="sidebar-shortcuts" aria-label="Atalhos de teclado">
        <p className="sidebar-section-title">Atalhos</p>
        <div className="sidebar-shortcut"><span>Novo terminal</span><kbd>Ctrl N</kbd></div>
        <div className="sidebar-shortcut"><span>Comandos</span><kbd>Ctrl P</kbd></div>
        <div className="sidebar-shortcut"><span>Ajustes</span><kbd>Ctrl ,</kbd></div>
      </div>

      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-settings"
          onClick={() => window.dispatchEvent(new Event('demaestro:open-guide'))}
          title="Guia de primeiros passos"
          aria-label="Guia de primeiros passos"
        >
          <Icon name="help" size={15} />
          <span>Guia</span>
        </button>
        <button
          type="button"
          className="sidebar-settings"
          onClick={() => window.dispatchEvent(new Event('demaestro:open-settings'))}
          title="Configurações"
          aria-label="Configurações"
        >
          <Icon name="settings" size={15} />
          <span>Ajustes</span>
        </button>
        <button
          type="button"
          className="sidebar-panel"
          onClick={onToggle}
          title="Ocultar sidebar"
          aria-label="Ocultar sidebar"
        >
          <Icon name="panel" size={15} />
        </button>
      </div>

      {dialogOpen && (
        <NewTerminalDialog
          open
          onClose={() => setDialogOpen(false)}
          onCreate={(options) => addTerminal(options.preset, options)}
        />
      )}
    </aside>
  )
}

export default WorkspaceSidebar
