import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import {
  COMMAND_CATEGORIES,
  filterCommands,
  getCommands,
  resolveRecentCommands,
  runCommand,
  subscribeCommands,
  type Command,
  type CommandCategory
} from './commands'
import { Icon } from './Icons'

interface CommandPaletteProps {
  open: boolean
  onClose(): void
}

const CATEGORY_TABS: Array<'All' | 'Recent' | CommandCategory> = ['All', 'Recent', ...COMMAND_CATEGORIES]

const CATEGORY_LABEL: Record<'All' | 'Recent' | CommandCategory, string> = {
  All: 'Todos',
  Recent: 'Recentes',
  General: 'Geral',
  Workspace: 'Workspace',
  Terminals: 'Terminais',
  Notes: 'Notas',
  Portals: 'Portais',
  Agents: 'Agentes',
  Settings: 'Ajustes'
}

function groupByCategory(commands: Command[]): Array<{ category: CommandCategory; items: Command[] }> {
  const groups = new Map<CommandCategory, Command[]>()
  for (const command of commands) {
    const list = groups.get(command.category) ?? []
    list.push(command)
    groups.set(command.category, list)
  }
  return COMMAND_CATEGORIES
    .filter((category) => groups.has(category))
    .map((category) => ({ category, items: groups.get(category) ?? [] }))
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [tab, setTab] = useState<'All' | 'Recent' | CommandCategory>('All')
  const [visible, setVisible] = useState(open)
  const [closing, setClosing] = useState(false)
  const [commands, setCommands] = useState<Command[]>(() => getCommands())
  const [recent, setRecent] = useState<Command[]>(() => resolveRecentCommands())
  const inputRef = useRef<HTMLInputElement | null>(null)
  const closeTimer = useRef<number | null>(null)

  useEffect(() => subscribeCommands(() => {
    setCommands(getCommands())
    setRecent(resolveRecentCommands())
  }), [])

  useEffect(() => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
    if (open) {
      setVisible(true)
      setClosing(false)
      setQuery('')
      setActive(0)
      setTab('All')
      setCommands(getCommands())
      setRecent(resolveRecentCommands())
      // focus after mount frame
      requestAnimationFrame(() => inputRef.current?.focus())
      return
    }
    if (visible) {
      setClosing(true)
      closeTimer.current = window.setTimeout(() => {
        setVisible(false)
        setClosing(false)
        closeTimer.current = null
      }, 150)
    }
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current)
    }
  }, [open, visible])

  const filtered = useMemo(() => filterCommands(query, commands), [query, commands])

  const sections = useMemo(() => {
    const needle = query.trim()
    if (needle) {
      const scoped = tab === 'All' || tab === 'Recent' ? filtered : filtered.filter((command) => command.category === tab)
      return groupByCategory(scoped)
    }
    if (tab === 'Recent') {
      return recent.length ? [{ category: 'Recent' as const, items: recent }] : []
    }
    const scoped = tab === 'All' ? filtered : filtered.filter((command) => command.category === tab)
    const groups = groupByCategory(scoped)
    if (tab === 'All' && recent.length) {
      return [{ category: 'Recent' as const, items: recent.slice(0, 4) }, ...groups]
    }
    return groups
  }, [filtered, query, recent, tab])

  const flat = useMemo(() => sections.flatMap((section) => section.items), [sections])

  useEffect(() => {
    if (active >= flat.length) setActive(flat.length ? flat.length - 1 : 0)
  }, [active, flat.length])

  if (!visible) return null

  function close() {
    if (closing) return
    onClose()
  }

  function run(index: number) {
    const command = flat[index]
    if (!command) return
    close()
    runCommand(command)
  }

  function moveTab(direction: 1 | -1) {
    const index = CATEGORY_TABS.indexOf(tab)
    const next = CATEGORY_TABS[(index + direction + CATEGORY_TABS.length) % CATEGORY_TABS.length]
    setTab(next)
    setActive(0)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((current) => (flat.length ? (current + 1) % flat.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((current) => (flat.length ? (current - 1 + flat.length) % flat.length : 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      run(active)
    } else if (event.key === 'Tab') {
      event.preventDefault()
      moveTab(event.shiftKey ? -1 : 1)
    }
  }

  let cursor = -1

  return (
    <div className={`palette-backdrop${closing ? ' closing' : ''}`} onMouseDown={close}>
      <section
        className={`command-palette${closing ? ' closing' : ''}`}
        role="dialog"
        aria-label="Paleta de comandos"
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="palette-search">
          <span className="palette-search-icon" aria-hidden="true">
            <Icon name="search" size={16} />
          </span>
          <input
            id="command-palette-input"
            ref={inputRef}
            type="text"
            value={query}
            placeholder="Buscar comandos, ações e ajustes…"
            aria-label="Buscar comando"
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
          />
          <kbd className="palette-kbd">Ctrl+P</kbd>
        </div>

        <div className="palette-tabs" role="tablist" aria-label="Categorias">
          {CATEGORY_TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              className={`palette-tab${tab === name ? ' active' : ''}`}
              onClick={() => { setTab(name); setActive(0); inputRef.current?.focus() }}
            >
              {CATEGORY_LABEL[name]}
            </button>
          ))}
        </div>

        <div className="palette-list" role="listbox" aria-label="Comandos">
          {flat.length === 0 ? (
            <div className="palette-empty">
              <p className="palette-empty-title">Nenhum resultado</p>
              <p className="palette-empty-hint">Tente buscar por um comando, ação ou ajuste.</p>
            </div>
          ) : sections.map((section) => (
            <div key={section.category} className="palette-group">
              <p className="palette-group-title">{CATEGORY_LABEL[section.category]}</p>
              {section.items.map((command) => {
                cursor += 1
                const index = cursor
                return (
                  <button
                    key={`${section.category}-${command.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    className={`palette-item${index === active ? ' active' : ''}`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => run(index)}
                  >
                    <span className="palette-item-icon" aria-hidden="true">
                      <Icon name={command.icon} size={15} />
                    </span>
                    <span className="palette-item-body">
                      <span className="palette-item-label">{command.label}</span>
                      <span className="palette-item-hint">{command.hint}</span>
                    </span>
                    {command.shortcut ? <kbd className="palette-item-shortcut">{command.shortcut}</kbd> : null}
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <footer className="palette-footer">
          <span><kbd>↑↓</kbd> navegar</span>
          <span><kbd>Tab</kbd> categoria</span>
          <span><kbd>↵</kbd> executar</span>
          <span><kbd>Esc</kbd> fechar</span>
        </footer>
      </section>
    </div>
  )
}

export default CommandPalette
