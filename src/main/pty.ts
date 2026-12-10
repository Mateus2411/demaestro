import { EventEmitter } from 'events'
import * as pty from 'node-pty'
import type { PresetId, TerminalStatus } from '../shared/types'
import { resolvePreset } from './presets'
import { stripAnsi, tailLines } from './buffers'

export { stripAnsi }

const BUFFER_LIMIT = 20000

export class PtyBuffer {
  private data = ''

  append(chunk: string): void {
    this.data += chunk
    if (this.data.length > BUFFER_LIMIT) {
      this.data = this.data.slice(this.data.length - BUFFER_LIMIT)
    }
  }

  mark(): number {
    return this.data.length
  }

  since(mark: number): string {
    const idx = Math.max(0, Math.min(mark, this.data.length))
    return stripAnsi(this.data.slice(idx))
  }

  tail(lines = 50): string {
    return stripAnsi(tailLines(this.data, lines))
  }

  get length(): number {
    return this.data.length
  }

  raw(): string {
    return this.data
  }
}

// Aliases for compatibility with other callers/tests.
export { PtyBuffer as TerminalBuffer }
export { PtyBuffer as SessionBuffer }

interface Session {
  id: string
  pty: pty.IPty
  buffer: PtyBuffer
  status: TerminalStatus
  lastOutputAt: number
  statusTimer: NodeJS.Timeout | null
  lastMark: number
  exited: boolean
}

export class PtyManager extends EventEmitter {
  private sessions = new Map<string, Session>()

  create(o: { id: string; preset: PresetId; cwd: string | null; cols: number; rows: number; env: Record<string, string> }): void {
    const { file, args } = resolvePreset(o.preset)
    const term = pty.spawn(file, args, {
      name: 'xterm-color',
      cols: o.cols || 80,
      rows: o.rows || 24,
      cwd: o.cwd || undefined,
      env: o.env,
      encoding: 'utf8',
      useConpty: process.platform === 'win32'
    })

    const session: Session = {
      id: o.id,
      pty: term,
      buffer: new PtyBuffer(),
      status: 'starting',
      lastOutputAt: Date.now(),
      statusTimer: null,
      lastMark: 0,
      exited: false
    }
    this.sessions.set(o.id, session)
    this.emit('status', { id: o.id, status: 'starting' })

    term.onData((data: string) => {
      session.buffer.append(data)
      session.lastOutputAt = Date.now()
      if (!session.exited && session.status !== 'running') {
        session.status = 'running'
        this.emit('status', { id: o.id, status: 'running' })
      }
      this.emit('data', { id: o.id, data })
      if (session.statusTimer) clearTimeout(session.statusTimer)
      session.statusTimer = setTimeout(() => {
        if (!session.exited && session.status === 'running') {
          session.status = 'idle'
          this.emit('status', { id: o.id, status: 'idle' })
        }
      }, 1200)
    })

    term.onExit(() => {
      session.exited = true
      session.status = 'exited'
      if (session.statusTimer) clearTimeout(session.statusTimer)
      this.emit('status', { id: o.id, status: 'exited' })
    })
  }

  write(id: string, data: string): void {
    const s = this.sessions.get(id)
    if (s && !s.exited) s.pty.write(data)
  }

  /** Sends Ctrl+C to break a busy loop (spinner, command in progress). */
  interrupt(id: string): boolean {
    const s = this.sessions.get(id)
    if (!s || s.exited) return false
    try {
      s.pty.write('\x03')
      return true
    } catch {
      return false
    }
  }

  resize(id: string, cols: number, rows: number): void {
    const s = this.sessions.get(id)
    if (s && !s.exited) {
      try { s.pty.resize(cols, rows) } catch { /* ignore */ }
    }
  }

  kill(id: string): void {
    const s = this.sessions.get(id)
    if (s) {
      try { s.pty.kill() } catch { /* ignore */ }
      if (s.statusTimer) clearTimeout(s.statusTimer)
      this.sessions.delete(id)
    }
  }

  killAll(): void {
    for (const id of [...this.sessions.keys()]) this.kill(id)
  }

  tail(id: string, lines?: number): string {
    const s = this.sessions.get(id)
    if (!s) return ''
    return s.buffer.tail(lines ?? 50)
  }

  mark(id: string): number {
    const s = this.sessions.get(id)
    if (!s) return 0
    const m = s.buffer.mark()
    s.lastMark = m
    return m
  }

  since(id: string, mark: number): string {
    const s = this.sessions.get(id)
    if (!s) return ''
    return s.buffer.since(mark)
  }

  waitForIdle(id: string, quietMs = 900, timeoutMs = 120000): Promise<string> {
    const s = this.sessions.get(id)
    if (!s) return Promise.resolve('')
    const startMark = s.lastMark
    return new Promise((resolve) => {
      const finish = () => {
        clearInterval(interval)
        clearTimeout(timeout)
        resolve(stripAnsi(s.buffer.since(startMark)))
      }
      const sawOutput = () => s.buffer.length > startMark
      const interval = setInterval(() => {
        if (s.exited) { finish(); return }
        if (sawOutput() && Date.now() - s.lastOutputAt >= quietMs) finish()
      }, Math.min(100, quietMs))
      const timeout = setTimeout(finish, timeoutMs)
      if (s.exited) finish()
    })
  }

  list(): { id: string; status: TerminalStatus }[] {
    return [...this.sessions.values()].map((s) => ({ id: s.id, status: s.status }))
  }
}