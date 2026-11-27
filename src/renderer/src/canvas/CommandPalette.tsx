import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { filterCommands } from './commands'
import { Icon } from './Icons'

interface CommandPaletteProps {
  open: boolean
  onClose(): void
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const results = filterCommands(query)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    inputRef.current?.focus()
  }, [open])

  if (!open) return null

  function run(index: number) {
    const command = results[index]
    if (!command) return
    closeRef.current()
    window.dispatchEvent(new CustomEvent(command.event))
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeRef.current()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((current) => (results.length ? (current + 1) % results.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((current) => (results.length ? (current - 1 + results.length) % results.length : 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      run(active)
    }
  }

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <section
        className="command-palette"
        role="dialog"
        aria-label="Paleta de comandos"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="palette-search">
          <Icon name="search" size={15} />
          <input
            id="command-palette-input"
            ref={inputRef}
            type="text"
            value={query}
            placeholder="Buscar comando..."
            aria-label="Buscar comando"
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
          />
          <kbd>Ctrl+K</kbd>
        </div>
        <div className="palette-list" role="listbox" aria-label="Comandos">
          {results.length === 0 ? (
            <p className="palette-empty">Nenhum comando encontrado.</p>
          ) : results.map((command, index) => (
            <button
              key={command.id}
              type="button"
              role="option"
              aria-selected={index === active}
              className={`palette-item${index === active ? ' active' : ''}`}
              onMouseEnter={() => setActive(index)}
              onClick={() => run(index)}
            >
              <span className="palette-item-label">{command.label}</span>
              <span className="palette-item-hint">{command.hint}</span>
            </button>
          ))}
        </div>
        <footer className="palette-footer">↑↓ navegar · Enter executar · Esc fechar</footer>
      </section>
    </div>
  )
}

export default CommandPalette
