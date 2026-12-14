import { useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { PRESETS, PRESET_IDS } from '@shared/types'
import { DEFAULT_CUSTOM_THEME } from '@shared/types'
import type { CustomThemeTokens, PresetId, ThemePresetId } from '@shared/types'
import { useSettings } from '../settings'
import { boundedNumber } from '@shared/settings'
import { createEmptyWorkspace } from '@shared/workspace'
import {
  duplicateWorkspace,
  removeWorkspace,
  renameWorkspace,
  setWorkspaceOpenOnStart,
  toggleStartupNode
} from '@shared/workspaces'
import type { WorkspaceRegistry } from '@shared/workspaces'
import { api } from '../api'
import type { VaultStatus } from '../api'
import { updateMessage } from '@shared/updates'
import type { UpdateState } from '@shared/updates'
import { Icon } from './Icons'

interface SettingsDialogProps {
  open: boolean
  onClose(): void
}

function parseOrigins(value: string): string[] {
  return value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean)
}

interface ThemeOption {
  id: ThemePresetId
  label: string
  accent: string
  swatch: [string, string, string]
}

const THEME_OPTIONS: ThemeOption[] = [
  { id: 'light', label: 'Claro', accent: '#0a84ff', swatch: ['#ffffff', '#f1f1f1', '#1d1d1f'] },
  { id: 'dark', label: 'Escuro', accent: '#5aa9ff', swatch: ['#111318', '#1c2028', '#eef1f5'] },
  { id: 'nord', label: 'Nord', accent: '#88c0d0', swatch: ['#2e3440', '#3b4252', '#eceff4'] },
  { id: 'solarized', label: 'Solarized', accent: '#268bd2', swatch: ['#fdf6e3', '#eee8d5', '#073642'] },
  { id: 'contrast', label: 'Alto contraste', accent: '#ffd60a', swatch: ['#000000', '#0a0a0a', '#ffffff'] },
  { id: 'custom', label: 'Personalizado', accent: '#0a84ff', swatch: ['#ffffff', '#eeeeee', '#1d1d1f'] }
]

const CUSTOM_FIELDS: Array<{ field: keyof CustomThemeTokens; label: string; id: string }> = [
  { field: 'bgCanvas', label: 'Fundo', id: 'settings-custom-canvas' },
  { field: 'surface', label: 'Superfície', id: 'settings-custom-surface' },
  { field: 'text', label: 'Texto', id: 'settings-custom-text' },
  { field: 'textSecondary', label: 'Texto secundário', id: 'settings-custom-text-secondary' },
  { field: 'border', label: 'Borda', id: 'settings-custom-border' }
]

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const settings = useSettings((s) => s.settings)
  const setSettings = useSettings((s) => s.setSettings)
  const [fontSize, setFontSize] = useState(String(settings.terminalFontSize))
  const [timeout, setTimeoutValue] = useState(String(settings.busReplyTimeout))
  const [pageTimeout, setPageTimeout] = useState(String(settings.pageActionTimeout))
  const [vaultStatus, setVaultStatus] = useState<VaultStatus | null>(null)
  const [cloudStatus, setCloudStatus] = useState('Desconectado')
  const [updateState, setUpdateState] = useState<UpdateState | null>(null)
  const [updateBusy, setUpdateBusy] = useState(false)
  const [agents, setAgents] = useState<Array<{ name: string; available: boolean }>>([])
  const [registry, setRegistry] = useState<WorkspaceRegistry | null>(null)
  const [newWorkspaceName, setNewWorkspaceName] = useState('')
  const [workspaceMenu, setWorkspaceMenu] = useState<{ x: number; y: number; id: string | null } | null>(null)
  const themeRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const workspaceMenuRef = useRef(workspaceMenu)
  workspaceMenuRef.current = workspaceMenu

  type NumberKey = 'terminalFontSize' | 'busReplyTimeout' | 'pageActionTimeout'

  const commitNumber = (value: string, min: number, max: number, key: NumberKey) => {
    if (!value.trim()) return
    setSettings({ [key]: boundedNumber(value, min, max, settings[key]) })
  }

  const closeDialog = () => {
    commitNumber(fontSize, 10, 20, 'terminalFontSize')
    commitNumber(timeout, 100, 60000, 'busReplyTimeout')
    commitNumber(pageTimeout, 500, 30000, 'pageActionTimeout')
    onClose()
  }

  const closeRef = useRef(closeDialog)
  closeRef.current = closeDialog

  useEffect(() => {
    if (!open) return
    themeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (workspaceMenuRef.current) {
        event.stopPropagation()
        window.dispatchEvent(new CustomEvent('demaestro:close-workspace-menu'))
      } else closeRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  useEffect(() => {
    setFontSize(String(settings.terminalFontSize))
    setTimeoutValue(String(settings.busReplyTimeout))
    setPageTimeout(String(settings.pageActionTimeout))
  }, [settings.terminalFontSize, settings.busReplyTimeout, settings.pageActionTimeout])

  useEffect(() => {
    if (!open) return
    let alive = true
    void api.vaultStatus().then((status) => {
      if (alive) setVaultStatus(status)
    }).catch(() => {
      if (alive) setVaultStatus(null)
    })
    void api.workspacesLoad().then((loaded) => {
      if (alive) setRegistry(loaded)
    }).catch(() => {})
    const offCloud = api.onCloudStatus((status) => {
      if (alive) setCloudStatus(status === 'connected' ? 'Conectado' : 'Desconectado')
    })
    void api.cloudStatus().then((status) => {
      if (alive) setCloudStatus(status === 'connected' ? 'Conectado' : 'Desconectado')
    }).catch(() => {})
    const offUpdate = api.onUpdateStatus((state) => {
      if (alive) setUpdateState(state)
    })
    void api.updateState().then((state) => {
      if (alive && state) setUpdateState(state)
    }).catch(() => {})
    void api.agentsList().then((list) => {
      if (alive) setAgents(list)
    }).catch(() => {})
    return () => { alive = false; offCloud(); offUpdate() }
  }, [open])

  useEffect(() => {
    if (!open) return
    const close = () => setWorkspaceMenu(null)
    const onDocMouseDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) close()
    }
    window.addEventListener('demaestro:close-workspace-menu', close)
    document.addEventListener('mousedown', onDocMouseDown)
    return () => {
      window.removeEventListener('demaestro:close-workspace-menu', close)
      document.removeEventListener('mousedown', onDocMouseDown)
    }
  }, [open])

  if (!open) return null

  const selected = registry?.workspaces.find((item) => item.workspace.id === registry.activeId)
    ?? registry?.workspaces[0]
    ?? null

  const applyRegistry = (next: WorkspaceRegistry) => {
    setRegistry(next)
    void api.workspacesSave(next).catch(() => {})
  }

  const addWorkspace = () => {
    if (!registry) return
    const name = newWorkspaceName.trim() || `Workspace ${registry.workspaces.length + 1}`
    const fresh = createEmptyWorkspace(name)
    applyRegistry({
      ...registry,
      activeId: fresh.id,
      workspaces: [...registry.workspaces.map((item) => ({ ...item, openOnStart: false })), {
        workspace: fresh,
        openOnStart: true,
        startupNodeIds: []
      }]
    })
    setNewWorkspaceName('')
  }

  const activate = (id: string) => {
    if (!registry) return
    applyRegistry({ ...registry, activeId: id })
    window.dispatchEvent(new CustomEvent('demaestro:activate-workspace', { detail: { id } }))
  }

  const targetId = (id?: string | null) => id ?? selected?.workspace.id ?? ''

  const rename = (name: string, id?: string | null) => {
    const target = targetId(id)
    if (!registry || !target) return
    applyRegistry(renameWorkspace(registry, target, name))
  }

  const duplicate = (id?: string | null) => {
    const target = targetId(id)
    if (!registry || !target) return
    applyRegistry(duplicateWorkspace(registry, target))
  }

  const remove = (id?: string | null) => {
    const target = targetId(id)
    if (!registry || !target || registry.workspaces.length < 2) return
    const next = removeWorkspace(registry, target)
    applyRegistry(next)
    if (next.activeId !== target) {
      window.dispatchEvent(new CustomEvent('demaestro:activate-workspace', { detail: { id: next.activeId } }))
    }
  }

  const setStartup = (openOnStart: boolean, id?: string | null) => {
    const target = targetId(id)
    if (!registry || !target) return
    applyRegistry(setWorkspaceOpenOnStart(registry, target, openOnStart))
    if (openOnStart) setSettings({ startupWorkspaceId: target })
  }

  const menuPosition = (event: ReactMouseEvent) => ({
    x: Math.max(4, Math.min(event.clientX, window.innerWidth - 210)),
    y: Math.max(4, Math.min(event.clientY, window.innerHeight - 190))
  })

  const runMenuAction = (action: () => void) => {
    action()
    window.dispatchEvent(new CustomEvent('demaestro:close-workspace-menu'))
  }

  const menuRecord = registry?.workspaces.find((item) => item.workspace.id === workspaceMenu?.id) ?? null
  const menuId = menuRecord?.workspace.id ?? null

  const vaultMissing = !settings.obsidianVaultPath || (vaultStatus !== null && !vaultStatus.connected)
  const vaultIsPlainFolder = vaultStatus?.connected === true && vaultStatus.vault === false

  const commitOnBlur = (value: string, min: number, max: number, key: NumberKey) => {
    if (value.trim()) setSettings({ [key]: boundedNumber(value, min, max, settings[key]) })
  }

  const pickVault = () => {
    void api.vaultPick().then((path) => {
      if (path) setSettings({ obsidianVaultPath: path })
    }).catch(() => {})
  }

  const updateErrorState = (error: unknown): UpdateState => ({
    status: 'error',
    currentVersion: updateState?.currentVersion ?? '',
    availableVersion: updateState?.availableVersion ?? '',
    notes: '',
    progress: 0,
    message: error instanceof Error ? error.message : String(error)
  })

  const runUpdate = async (action: 'check' | 'download') => {
    setUpdateBusy(true)
    try {
      const next = action === 'check' ? await api.updateCheck() : await api.updateDownload()
      setUpdateState(next)
    } catch (error) {
      setUpdateState(updateErrorState(error))
    } finally {
      setUpdateBusy(false)
    }
  }

  const installUpdate = async () => {
    setUpdateBusy(true)
    try {
      setUpdateState(await api.updateInstall())
    } catch (error) {
      setUpdateState(updateErrorState(error))
    } finally {
      setUpdateBusy(false)
    }
  }

  const openGuide = () => {
    closeDialog()
    window.dispatchEvent(new Event('demaestro:open-guide'))
  }

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog() }}>
      <section className="settings-dialog dialog" role="dialog" aria-modal="true" aria-label="Configurações">
        <header className="settings-header">
          <div className="settings-heading">
            <p className="settings-eyebrow">Preferências</p>
            <h2 className="dialog-title">Configurações</h2>
          </div>
          <button
            type="button"
            className="dialog-close"
            onClick={closeDialog}
            aria-label="Fechar configurações"
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="settings-body">
        <div className="settings-section" id="settings-guide">
          <h3 className="settings-section-title">Ajuda</h3>
          <div className="settings-row">
            <span>Primeiros passos</span>
            <button
              type="button"
              id="settings-open-guide"
              className="btn-secondary"
              onClick={openGuide}
            >Abrir guia</button>
          </div>
          <p className="settings-hint">
            Aprenda a vincular notas, nuvem e agentes, sem precisar programar.
          </p>
        </div>

        <div className="settings-section">
          <h3 className="settings-section-title">Aparência</h3>
          <div className="settings-row settings-row-stack">
            <span className="settings-label" id="settings-theme-label">Tema</span>
            <div className="theme-grid" role="group" aria-labelledby="settings-theme-label">
              {THEME_OPTIONS.map((option, index) => {
                const active = settings.preset === option.id
                const followsSystem = option.id === 'light' || option.id === 'dark'
                const swatch = option.id === 'custom'
                  ? [settings.custom.bgCanvas, settings.custom.surface, settings.custom.text]
                  : option.swatch
                return (
                  <button
                    key={option.id}
                    type="button"
                    ref={index === 0 ? themeRef : undefined}
                    autoFocus={index === 0}
                    className="theme-card"
                    aria-pressed={active}
                    disabled={settings.followSystem && !followsSystem}
                    onKeyDown={(event) => {
                      const cards = Array.from(document.querySelectorAll<HTMLButtonElement>('.theme-grid .theme-card'))
                      const index = cards.indexOf(event.currentTarget)
                      if (index < 0) return
                      let next = index
                      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % cards.length
                      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + cards.length) % cards.length
                      else if (event.key === 'Home') next = 0
                      else if (event.key === 'End') next = cards.length - 1
                      else return
                      event.preventDefault()
                      cards[next]?.focus()
                    }}
                    onClick={() => setSettings({
                      preset: option.id,
                      followSystem: false,
                      accent: option.id === 'custom' ? settings.accent : option.accent
                    })}
                  >
                    <span className="theme-swatch" aria-hidden="true">
                      {swatch.map((color, position) => (
                        <span key={position} style={{ background: color }} />
                      ))}
                    </span>
                    <span className="theme-card-label">{option.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="settings-row">
            <label htmlFor="settings-accent">Cor de destaque</label>
            <span className="accent-control">
              <input
                id="settings-accent"
                type="color"
                value={settings.accent}
                onChange={(event) => setSettings({ accent: event.target.value })}
              />
              <button
                type="button"
                className="btn-secondary accent-reset"
                onClick={() => {
                  const option = THEME_OPTIONS.find((item) => item.id === settings.preset)
                  if (option && option.id !== 'custom') setSettings({ accent: option.accent })
                }}
              >
                Restaurar padrão do preset
              </button>
            </span>
          </div>
          <div className="settings-row">
            <label htmlFor="settings-follow-system">Seguir o tema do sistema</label>
            <input
              id="settings-follow-system"
              type="checkbox"
              checked={settings.followSystem}
              onChange={(event) => setSettings({
                followSystem: event.target.checked,
                ...(event.target.checked ? { preset: 'light' as ThemePresetId } : {})
              })}
            />
          </div>
          {settings.preset === 'custom' && !settings.followSystem && (
            <div className="custom-theme-editor">
              <div className="settings-row">
                <label htmlFor="settings-custom-base">Base</label>
                <select
                  id="settings-custom-base"
                  className="dialog-select"
                  value={settings.custom.base}
                  onChange={(event) => setSettings({
                    custom: { ...settings.custom, base: event.target.value as 'light' | 'dark' }
                  })}
                >
                  <option value="light">Clara</option>
                  <option value="dark">Escura</option>
                </select>
              </div>
              {CUSTOM_FIELDS.map(({ field, label, id }) => (
                <div className="settings-row" key={field}>
                  <label htmlFor={id}>{label}</label>
                  <input
                    id={id}
                    type="color"
                    value={settings.custom[field]}
                    onChange={(event) => setSettings({
                      custom: { ...settings.custom, [field]: event.target.value }
                    })}
                  />
                </div>
              ))}
            </div>
          )}
          <div className="settings-row">
            <span className="settings-label">Restaurar padrão</span>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setSettings({
                accent: THEME_OPTIONS.find((option) => option.id === settings.preset)?.accent ?? settings.accent,
                ...(settings.preset === 'custom' ? { custom: { ...DEFAULT_CUSTOM_THEME } } : {})
              })}
            >
              Restaurar tema e cores
            </button>
          </div>
          <p className="settings-hint">
            O tema vale para o canvas, os painéis e a cor de destaque. O terminal segue escuro para manter a leitura.
          </p>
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
              value={fontSize}
              onChange={(event) => setFontSize(event.target.value)}
              onBlur={(event) => commitOnBlur(event.target.value, 10, 20, 'terminalFontSize')}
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
              {PRESET_IDS.map((id) => <option key={id} value={id}>{PRESETS[id].label}</option>)}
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
              value={timeout}
              onChange={(event) => setTimeoutValue(event.target.value)}
              onBlur={(event) => commitOnBlur(event.target.value, 100, 60000, 'busReplyTimeout')}
            />
          </div>
        </div>

        <div className="settings-section">
          <h3 className="settings-section-title">Controle de portal</h3>
          <div className="settings-row">
            <label htmlFor="settings-page-control">Permitir controle de portais</label>
            <input
              id="settings-page-control"
              type="checkbox"
              checked={settings.pageControlEnabled}
              onChange={(event) => setSettings({ pageControlEnabled: event.target.checked })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="settings-page-timeout">Timeout de ação</label>
            <input
              id="settings-page-timeout"
              className="dialog-input"
              type="number"
              min={500}
              max={30000}
              value={pageTimeout}
              onChange={(event) => setPageTimeout(event.target.value)}
              onBlur={(event) => commitOnBlur(event.target.value, 500, 30000, 'pageActionTimeout')}
            />
          </div>
        </div>

        {vaultMissing && (
          <div className="vault-callout" role="alert">
            <strong>Nenhum vault selecionado.</strong> Escolha uma pasta em Configurações → Obsidian para usar notas Markdown.
          </div>
        )}
        {vaultIsPlainFolder && (
          <div className="vault-callout vault-callout-info" role="status">
            Pasta Markdown comum conectada (sem .obsidian). As notas funcionam normalmente.
          </div>
        )}

        <div className="settings-section">
          <h3 className="settings-section-title">Obsidian</h3>
          <div className="settings-row">
            <label htmlFor="settings-vault-path">Pasta do vault</label>
            <input
              id="settings-vault-path"
              className="dialog-input"
              value={settings.obsidianVaultPath}
              placeholder="Nenhum vault conectado"
              readOnly
            />
          </div>
          <div className="settings-row">
            <span>Notas Markdown do vault</span>
            <span className="settings-actions">
              <button type="button" className="btn-secondary" onClick={pickVault}>Escolher vault…</button>
              <button type="button" className="btn-secondary" onClick={() => { void api.vaultOpen().catch(() => {}) }}>Abrir vault</button>
            </span>
          </div>
          <div className="settings-row">
            <span className="settings-status">
              {vaultStatus?.connected
                ? `Conectado: ${vaultStatus.path} · ${vaultStatus.noteCount} notas${vaultStatus.vault ? ' · vault Obsidian' : ''}`
                : 'Nenhum vault conectado'}
            </span>
          </div>
        </div>

        <div className="settings-section" id="settings-agents">
          <h3 className="settings-section-title">Agentes detectados</h3>
          <div className="settings-row">
            <span>
              {agents.length
                ? agents.map((agent) => `${agent.name}: ${agent.available ? 'disponível' : 'não encontrado'}`).join(' · ')
                : 'Nenhum agente verificado ainda.'}
            </span>
          </div>
        </div>

        <div className="settings-section" id="settings-cloud">
          <h3 className="settings-section-title">Nuvem</h3>
          <div className="settings-row">
            <label htmlFor="settings-cloud-url">URL da nuvem</label>
            <input
              id="settings-cloud-url"
              className="dialog-input"
              value={settings.cloudUrl}
              placeholder="https://nuvem.example"
              onChange={(event) => setSettings({ cloudUrl: event.target.value })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="settings-cloud-email">E-mail</label>
            <input
              id="settings-cloud-email"
              className="dialog-input"
              value={settings.cloudEmail}
              placeholder="voce@example.com"
              onChange={(event) => setSettings({ cloudEmail: event.target.value })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="settings-cloud-token">Token da nuvem</label>
            <input
              id="settings-cloud-token"
              className="dialog-input"
              type="password"
              value={settings.cloudToken}
              placeholder="Cole um novo token (deixe vazio para manter o atual)"
              autoComplete="off"
              onChange={(event) => setSettings({ cloudToken: event.target.value })}
            />
          </div>
          <div className="settings-row">
            <span>Status</span>
            <span className="settings-status">{cloudStatus}</span>
          </div>
          <div className="settings-row">
            <span>Acesso entre dispositivos</span>
            <span className="settings-actions">
              <button
                type="button"
                id="settings-cloud-connect"
                className="btn-secondary"
                disabled={!settings.cloudUrl || !settings.cloudToken}
                onClick={() => {
                  void api.cloudConnect({ url: settings.cloudUrl, token: settings.cloudToken }).catch(() => {})
                }}
              >Conectar</button>
              <button
                type="button"
                id="settings-cloud-sync"
                className="btn-secondary"
                onClick={() => { void api.cloudSync().catch(() => {}) }}
              >Sincronizar agora</button>
              <button type="button" id="settings-cloud-disconnect" className="btn-secondary" onClick={() => {
                void api.cloudDisconnect().catch(() => {})
              }}>Desconectar</button>
            </span>
          </div>
        </div>

        <div className="settings-section update-section" id="settings-updates">
          <h3 className="settings-section-title">Atualizações</h3>
          <div className="settings-row">
            <label htmlFor="update-url">URL do servidor de atualizações</label>
            <input
              id="update-url"
              className="dialog-input"
              value={settings.updateUrl}
              placeholder="Usa o release do GitHub"
              onChange={(event) => setSettings({ updateUrl: event.target.value })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="update-auto">Verificar automaticamente</label>
            <input
              id="update-auto"
              type="checkbox"
              checked={settings.autoCheckEnabled}
              onChange={(event) => setSettings({ autoCheckEnabled: event.target.checked })}
            />
          </div>
          <div className="settings-row">
            <span>Versão instalada</span>
            <span className="settings-status">{updateState?.currentVersion || '—'}</span>
          </div>
          <div className="settings-row">
            <span className="update-status" id="update-status" role="status">
              {updateState ? updateMessage(updateState) : 'Nenhuma verificação feita ainda.'}
            </span>
          </div>
          {updateState?.status === 'downloading' && (
            <div
              className="update-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(updateState.progress)}
            >
              <span style={{ width: `${Math.max(0, Math.min(100, Math.round(updateState.progress)))}%` }} />
            </div>
          )}
          {updateState?.notes && <p className="update-notes">{updateState.notes}</p>}
          <div className="settings-row">
            <span>Ações de atualização</span>
            <span className="settings-actions">
              <button
                type="button"
                id="update-check"
                className="btn-secondary"
                disabled={updateBusy}
                onClick={() => { void runUpdate('check') }}
              >Verificar</button>
              <button
                type="button"
                id="update-download"
                className="btn-secondary"
                disabled={updateBusy || updateState?.status !== 'available'}
                onClick={() => { void runUpdate('download') }}
              >Baixar</button>
              <button
                type="button"
                id="update-install"
                className="btn-secondary"
                disabled={updateBusy || updateState?.status !== 'ready'}
                onClick={() => { void installUpdate() }}
              >Instalar</button>
            </span>
          </div>
        </div>

        <div className="settings-section" id="settings-workspaces">
          <h3 className="settings-section-title">Workspaces</h3>
          <div
            className="workspace-list"
            id="workspace-list"
            onContextMenu={(event) => {
              event.preventDefault()
              setWorkspaceMenu({ ...menuPosition(event), id: null })
            }}
          >
            {(registry?.workspaces ?? []).map((item) => (
              <button
                key={item.workspace.id}
                type="button"
                className={`workspace-item${item.workspace.id === registry?.activeId ? ' active' : ''}`}
                onClick={() => activate(item.workspace.id)}
                onContextMenu={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setWorkspaceMenu({ ...menuPosition(event), id: item.workspace.id })
                }}
              >
                <span>{item.workspace.name}</span>
                <span className="workspace-item-meta">
                  {item.openOnStart ? 'Abre ao iniciar' : `${item.workspace.nodes.length} nós`}
                </span>
              </button>
            ))}
          </div>
          <div className="settings-row">
            <label htmlFor="workspace-new-name">Novo workspace</label>
            <span className="settings-actions">
              <input
                id="workspace-new-name"
                className="dialog-input"
                value={newWorkspaceName}
                placeholder="Nome do workspace"
                onChange={(event) => setNewWorkspaceName(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') addWorkspace() }}
              />
              <button type="button" id="workspace-new" className="btn-secondary" onClick={addWorkspace}>Criar</button>
            </span>
          </div>
          <div className="settings-row">
            <span>Ações do workspace selecionado</span>
            <span className="settings-actions">
              <button type="button" id="workspace-rename" className="btn-secondary" onClick={() => {
                const name = window.prompt('Novo nome do workspace', selected?.workspace.name ?? '')
                if (name !== null) rename(name)
              }}>Renomear</button>
              <button type="button" id="workspace-duplicate" className="btn-secondary" onClick={() => duplicate()}>Duplicar</button>
              <button
                type="button"
                id="workspace-delete"
                className="btn-secondary"
                disabled={(registry?.workspaces.length ?? 1) < 2}
                onClick={() => remove()}
              >Excluir</button>
              <button
                type="button"
                id="workspace-activate"
                className="btn-secondary"
                disabled={!selected || selected.workspace.id === registry?.activeId}
                onClick={() => selected && activate(selected.workspace.id)}
              >Ativar</button>
            </span>
          </div>
          <div className="settings-row">
            <label htmlFor="workspace-startup-id">Abrir ao iniciar</label>
            <input
              id="workspace-startup-id"
              type="checkbox"
              checked={selected?.openOnStart ?? false}
              disabled={!selected}
              onChange={(event) => setStartup(event.target.checked)}
            />
          </div>
          <div className="workspace-node-list" id="workspace-startup-list">
            <p className="workspace-node-title">O que abrir neste workspace</p>
            {!selected && <p className="workspace-node-empty">Carregando workspaces…</p>}
            {selected && selected.workspace.nodes.length === 0 && <p className="workspace-node-empty">Nenhum nó neste workspace.</p>}
            {selected?.workspace.nodes.map((node) => (
              <label key={node.id} className="workspace-node-row">
                <input
                  type="checkbox"
                  checked={selected.startupNodeIds.includes(node.id)}
                  onChange={() => applyRegistry(toggleStartupNode(registry!, selected.workspace.id, node.id))}
                />
                <span>{node.title || 'Sem título'}</span>
              </label>
            ))}
          </div>
        </div>

        {workspaceMenu && (
          <div
            ref={menuRef}
            className="workspace-context-menu"
            style={{ left: workspaceMenu.x, top: workspaceMenu.y }}
            onContextMenu={(event) => event.preventDefault()}
          >
            {menuRecord && (
              <button type="button" onClick={() => runMenuAction(() => activate(menuRecord.workspace.id))}>
                Abrir workspace
              </button>
            )}
            <button type="button" onClick={() => runMenuAction(addWorkspace)}>
              Criar novo workspace
            </button>
            {menuRecord && (
              <>
                <button type="button" onClick={() => runMenuAction(() => {
                  const name = window.prompt('Novo nome do workspace', menuRecord.workspace.name)
                  if (name !== null) rename(name, menuId)
                })}>Renomear…</button>
                <button type="button" onClick={() => runMenuAction(() => duplicate(menuId))}>
                  Duplicar
                </button>
                <button
                  type="button"
                  disabled={(registry?.workspaces.length ?? 1) < 2}
                  onClick={() => runMenuAction(() => remove(menuId))}
                >Excluir</button>
                <button type="button" onClick={() => runMenuAction(() => setStartup(!menuRecord.openOnStart, menuId))}>
                  Abrir ao iniciar
                </button>
              </>
            )}
          </div>
        )}

        </div>

        <div className="dialog-actions settings-actions-bar">
          <button type="button" className="btn-primary" onClick={closeDialog}>Fechar</button>
        </div>
      </section>
    </div>
  )
}

export default SettingsDialog
