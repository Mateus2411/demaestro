import { useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import type { PresetId } from '@shared/types'
import { PRESETS, PRESET_IDS } from '@shared/types'
import { useSettings } from '../settings'

export interface NewTerminalDialogProps {
  open: boolean
  onClose(): void
  onCreate(o: { title: string; preset: PresetId; cwd: string | null }): void
}

export default function NewTerminalDialog({ open, onClose, onCreate }: NewTerminalDialogProps) {
  const [title, setTitle] = useState('')
  const [preset, setPreset] = useState<PresetId>(() => useSettings.getState().settings.defaultPreset)
  const [cwd, setCwd] = useState('')

  if (!open) return null

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    onCreate({ title: title.trim() || PRESETS[preset].label, preset, cwd: cwd.trim() || null })
    setTitle('')
    setCwd('')
    setPreset(useSettings.getState().settings.defaultPreset)
    onClose()
  }

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <form className="dialog" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2 className="dialog-title">Novo terminal</h2>
        <label className="dialog-label" htmlFor="terminal-title">Título</label>
        <input id="terminal-title" className="dialog-input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        <span className="dialog-label">Preset</span>
        <div className="preset-grid" role="radiogroup" aria-label="Preset do agente">
          {PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={preset === id}
              className={`preset-card${preset === id ? ' active' : ''}`}
              onClick={() => setPreset(id)}
              style={{ '--preset-color': PRESETS[id].color } as CSSProperties}
            >
              <span className="preset-dot" />
              <span className="preset-info">
                <span className="preset-name">{PRESETS[id].label}</span>
                <span className="preset-command">{PRESETS[id].command ?? 'shell padrão'}</span>
              </span>
            </button>
          ))}
        </div>
        <label className="dialog-label" htmlFor="terminal-cwd">Diretório (opcional)</label>
        <input id="terminal-cwd" className="dialog-input" value={cwd} onChange={(e) => setCwd(e.target.value)} placeholder="~/projetos" />
        <div className="dialog-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary">Criar</button>
        </div>
      </form>
    </div>
  )
}
