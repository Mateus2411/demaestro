import React, { useEffect, useRef, useState } from 'react'
import type { CanvasNode, PortalNode, TerminalNode, Viewport, Workspace } from '@shared/types'
import { mobileApi } from './api'

type Screen = 'login' | 'workspaces' | 'canvas' | 'terminal'

export default function App() {
  const [screen, setScreen] = useState<Screen>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [token, setToken] = useState<string | null>(mobileApi.getToken())
  const [workspaces, setWorkspaces] = useState<Array<{ id: string; name: string }>>([])
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 })
  const [terminalLines, setTerminalLines] = useState<string[]>([])
  const [pcOnline, setPcOnline] = useState(false)
  const [selectedTerminal, setSelectedTerminal] = useState<string | null>(null)
  const panning = useRef(false)
  const lastPoint = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (token) setScreen('workspaces')
  }, [token])

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    try {
      const result = await mobileApi.login(email, password)
      mobileApi.setToken(result.token)
      setToken(result.token)
      setScreen('workspaces')
    } catch (err) {
      setError('Falha ao entrar. Verifique e-mail e senha.')
    }
  }

  async function loadWorkspaces() {
    try {
      const list = await mobileApi.listWorkspaces()
      setWorkspaces(list)
    } catch {
      setWorkspaces([])
    }
  }

  async function openWorkspace(id: string) {
    try {
      const data = (await mobileApi.getWorkspace(id)) as Workspace
      setWorkspace(data)
      setViewport(data.viewport ?? { x: 0, y: 0, zoom: 1 })
      setScreen('canvas')
    } catch {
      setError('Não foi possível carregar o workspace.')
    }
  }

  useEffect(() => {
    if (screen === 'workspaces') loadWorkspaces()
  }, [screen])

  useEffect(() => {
    if (screen !== 'terminal') return
    const source = mobileApi.subscribe((event: any) => {
      setPcOnline(true)
      const data = event?.data
      if (typeof data === 'string') {
        try {
          const parsed = JSON.parse(data)
          if (parsed?.type === 'pty:data' || parsed?.event === 'pty:data') {
            setTerminalLines((lines) => [...lines, String(parsed.data ?? '')])
          }
        } catch {
          setTerminalLines((lines) => [...lines, data])
        }
      }
    })
    const timeout = window.setTimeout(() => {
      setPcOnline((online) => online)
    }, 4000)
    if (!source) setPcOnline(false)
    return () => {
      window.clearTimeout(timeout)
      source?.close()
    }
  }, [screen])

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    panning.current = true
    lastPoint.current = { x: event.clientX, y: event.clientY }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!panning.current || !lastPoint.current) return
    const dx = event.clientX - lastPoint.current.x
    const dy = event.clientY - lastPoint.current.y
    lastPoint.current = { x: event.clientX, y: event.clientY }
    setViewport((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))
  }

  function onPointerUp() {
    panning.current = false
    lastPoint.current = null
  }

  function onWheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault()
    const delta = event.deltaY < 0 ? 1.1 : 0.9
    setViewport((v) => ({ ...v, zoom: Math.min(3, Math.max(0.3, v.zoom * delta)) }))
  }

  const terminals = (workspace?.nodes ?? []).filter((n): n is TerminalNode => n.type === 'terminal')
  const portals = (workspace?.nodes ?? []).filter((n): n is PortalNode => n.type === 'portal')

  async function sendInput(value: string) {
    if (!selectedTerminal) return
    await mobileApi.sendPtyInput(selectedTerminal, value + '\n')
  }

  return (
    <div className="app">
      <nav className="bottom-nav" aria-label="Navegação">
        <button onClick={() => setScreen('login')}>Login</button>
        <button onClick={() => setScreen('workspaces')}>Workspaces</button>
        <button onClick={() => setScreen('canvas')}>Canvas</button>
        <button onClick={() => setScreen('terminal')}>Terminal</button>
      </nav>

      {screen === 'login' && (
        <section className="screen login-screen">
          <h1>Login</h1>
          <form onSubmit={handleLogin}>
            <label>
              E-mail
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
              />
            </label>
            <label>
              Senha
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && <p className="error">{error}</p>}
            <button type="submit" className="btn-primary">Entrar</button>
          </form>
        </section>
      )}

      {screen === 'workspaces' && (
        <section className="screen workspaces-screen">
          <h1>Workspaces</h1>
          <button className="btn-secondary" onClick={loadWorkspaces}>Atualizar</button>
          <ul className="workspace-list">
            {workspaces.map((ws) => (
              <li key={ws.id}>
                <button onClick={() => openWorkspace(ws.id)}>{ws.name || ws.id}</button>
              </li>
            ))}
            {workspaces.length === 0 && <li className="empty">Nenhum workspace encontrado.</li>}
          </ul>
          {error && <p className="error">{error}</p>}
        </section>
      )}

      {screen === 'canvas' && (
        <section className="screen canvas-screen">
          <h1>Canvas</h1>
          <div
            className="canvas-viewport"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onWheel={onWheel}
            style={{ touchAction: 'none' }}
          >
            <div
              className="canvas-world"
              style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }}
            >
              {(workspace?.nodes ?? []).map((node) => (
                <div
                  key={node.id}
                  className="canvas-node"
                  style={{ left: node.frame.x, top: node.frame.y, width: node.frame.w, height: node.frame.h }}
                >
                  <div className="node-header">{node.title}</div>
                  <div className="node-body">
                    {node.type === 'portal' && (
                      <div className="portal-card">
                        <span>{(node as PortalNode).url}</span>
                        <button className="btn-secondary">Abrir no PC</button>
                      </div>
                    )}
                    {node.type === 'terminal' && (
                      <div className="terminal-card">Terminal: {node.title}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="zoom-value">{Math.round(viewport.zoom * 100)}%</div>
        </section>
      )}

      {screen === 'terminal' && (
        <section className="screen terminal-screen">
          <h1>Terminal remoto</h1>
          <div className="terminal-picker">
            {terminals.map((t) => (
              <button
                key={t.id}
                className={selectedTerminal === t.id ? 'active' : ''}
                onClick={() => setSelectedTerminal(t.id)}
              >
                {t.title}
              </button>
            ))}
            {terminals.length === 0 && <p className="empty">Nenhum terminal no workspace.</p>}
          </div>
          <pre className="terminal-output">
            {terminalLines.length ? terminalLines.join('') : (pcOnline ? '' : 'PC offline')}
          </pre>
          {!pcOnline && <p className="offline">PC offline</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const input = (e.currentTarget.elements.namedItem('cmd') as HTMLInputElement)?.value ?? ''
              sendInput(input)
            }}
          >
            <input name="cmd" placeholder="comando" />
            <button type="submit" className="btn-primary">Enviar</button>
          </form>
        </section>
      )}
    </div>
  )
}
