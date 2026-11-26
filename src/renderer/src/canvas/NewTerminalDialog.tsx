import { useState } from 'react'
import type { FormEvent } from 'react'
import type { PresetId } from '@shared/types'
import { PRESETS, PRESET_IDS } from '@shared/types'

export interface NewTerminalDialogProps {
  open: boolean
  onClose(): void
  onCreate(o: { title: string; preset: PresetId; cwd: string | null }): void
}

export default function NewTerminalDialog({ open, onClose, onCreate }: NewTerminalDialogProps) {
  const [title, setTitle] = useState('')
  const [preset, setPreset] = useState<PresetId>('shell')
  const [cwd, setCwd] = useState('')

  if (!open) return null

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    onCreate({ title: title.trim() || PRESETS[preset].label, preset, cwd: cwd.trim() || null })
    setTitle('')
    setCwd('')
    setPreset('shell')
    onClose()
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
      }}
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        style={{
          background: '#0f172a',
          color: '#e2e8f0',
          padding: 20,
          borderRadius: 8,
          minWidth: 320,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          border: '1px solid #1e293b'
        }}
      >
        <h3 style={{ margin: 0, fontSize: 16 }}>New Terminal</h3>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} style={{ padding: 6, borderRadius: 4, border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
          Preset
          <select value={preset} onChange={(e) => setPreset(e.target.value as PresetId)} style={{ padding: 6, borderRadius: 4, border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0' }}>
            {PRESET_IDS.map((p) => (
              <option key={p} value={p}>{PRESETS[p].label}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
          Working directory (optional)
          <input value={cwd} onChange={(e) => setCwd(e.target.value)} style={{ padding: 6, borderRadius: 4, border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0' }} />
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} style={{ padding: '6px 12px', borderRadius: 4, border: '1px solid #334155', background: 'transparent', color: '#e2e8f0', cursor: 'pointer' }}>Cancel</button>
          <button type="submit" style={{ padding: '6px 12px', borderRadius: 4, border: 'none', background: '#2563eb', color: 'white', cursor: 'pointer' }}>Create</button>
        </div>
      </form>
    </div>
  )
}