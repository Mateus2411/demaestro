import { useEffect } from 'react'
import { PRESET_IDS } from '@shared/types'
import type { PresetId, ThemeMode } from '@shared/types'
import { useSettings } from '../settings'

interface SettingsDialogProps {
  open: boolean
  onClose(): void
}

function parseOrigins(value: string): string[] {
  return value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean)
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const settings = useSettings((s) => s.settings)
  const setSettings = useSettings((s) => s.setSettings)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="settings-dialog dialog" role="dialog" aria-modal="true" aria-label="Configurações">
        <h2 className="dialog-title">Configurações</h2>

        <div className="settings-section">
          <h3 className="settings-section-title">Aparência</h3>
          <div className="settings-row">
            <label htmlFor="settings-theme">Tema</label>
            <select
              id="settings-theme"
              className="dialog-select"
              value={settings.theme}
              onChange={(event) => setSettings({ theme: event.target.value as ThemeMode })}
            >
              <option value="light">Claro</option>
              <option value="dark">Escuro</option>
              <option value="system">Sistema</option>
            </select>
          </div>
        </div>

        <div className="settings-section">
          <h3 className="settings-section-title">Canvas</h3>
          <div className="settings-row">
            <label htmlFor="settings-grid">Mostrar grade</label>
            <input
              id="settings-grid"
              type="checkbox"
              checked={settings.showGrid}
              onChange={(event) => setSettings({ showGrid: event.target.checked })}
            />
          </div>
        </div>

        <div className="settings-section">
          <h3 className="settings-section-title">Terminais</h3>
          <div className="settings-row">
            <label htmlFor="settings-font-size">Tamanho da fonte do terminal</label>
            <input
              id="settings-font-size"
              className="dialog-input"
              type="number"
              min={10}
              max={20}
              value={settings.terminalFontSize}
              onChange={(event) => setSettings({ terminalFontSize: Number(event.target.value) })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="settings-preset">Preset padrão</label>
            <select
              id="settings-preset"
              className="dialog-select"
              value={settings.defaultPreset}
              onChange={(event) => setSettings({ defaultPreset: event.target.value as PresetId })}
            >
              {PRESET_IDS.map((preset) => <option key={preset} value={preset}>{preset}</option>)}
            </select>
          </div>
        </div>

        <div className="settings-section">
          <h3 className="settings-section-title">Comunicação</h3>
          <div className="settings-row">
            <label htmlFor="settings-bus">Bus de mensagens</label>
            <input
              id="settings-bus"
              type="checkbox"
              checked={settings.busEnabled}
              onChange={(event) => setSettings({ busEnabled: event.target.checked })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="settings-origins">Origens permitidas</label>
            <textarea
              id="settings-origins"
              className="dialog-input"
              rows={3}
              value={settings.allowedOrigins.join('\n')}
              onChange={(event) => setSettings({ allowedOrigins: parseOrigins(event.target.value) })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="settings-timeout">Timeout de resposta</label>
            <input
              id="settings-timeout"
              className="dialog-input"
              type="number"
              min={100}
              max={60000}
              value={settings.busReplyTimeout}
              onChange={(event) => setSettings({ busReplyTimeout: Number(event.target.value) })}
            />
          </div>
        </div>

        <div className="dialog-actions">
          <button type="button" className="btn-primary" onClick={onClose}>Fechar</button>
        </div>
      </section>
    </div>
  )
}

export default SettingsDialog
