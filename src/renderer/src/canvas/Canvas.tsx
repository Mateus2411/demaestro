import { useEffect, useRef, useState } from 'react'
import { useWorkspace } from '../store'
import { clampZoom } from './geometry'
import { effectiveGridOpacity } from './visualMath'
import { useSettings } from '../settings'
import { shouldCaptureCanvasSpace, isTextEntryTarget } from '@shared/shortcuts'
import { nodeComponent } from './nodeRegistry'
import Connections from './Connections'
import {
  velocityFromKeys,
  panViewport,
  zoomViewport,
  CAMERA_PAN_SPEED_PX_PER_SEC,
  CAMERA_ZOOM_RATE
} from './cameraControls'

export function Canvas() {
  const workspace = useWorkspace((s) => s.workspace)
  const viewport = workspace.viewport
  const nodes = workspace.nodes
  const connectFrom = useWorkspace((s) => s.connectFrom)
  const setViewport = useWorkspace((s) => s.setViewport)
  const showGrid = useSettings((s) => s.settings.showGrid)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const [spacePressed, setSpacePressed] = useState(false)
  const [panning, setPanning] = useState(false)
  const panRef = useRef<{ startX: number; startY: number; vx: number; vy: number } | null>(null)
  const pressedRef = useRef<Set<string>>(new Set())
  const cursorRef = useRef<{ x: number; y: number } | null>(null)
  const middleDownRef = useRef(false)

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && shouldCaptureCanvasSpace(e.target)) {
        e.preventDefault()
        setSpacePressed(true)
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  // Teclas de câmera livre (WASD/setas + Q/E + Shift). Ignora quando digitando.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTextEntryTarget(e.target)) return
      const key = e.key.toLowerCase()
      const tracked = ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', 'q', 'e', 'shift']
      if (!tracked.includes(key)) return
      pressedRef.current.add(key)
      e.preventDefault()
    }
    const up = (e: KeyboardEvent) => {
      pressedRef.current.delete(e.key.toLowerCase())
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
    }
  }, [])

  // Loop de câmera livre: aplica velocidade das teclas pressionadas a cada frame.
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const keys = pressedRef.current
      const ck = {
        up: keys.has('w') || keys.has('arrowup'),
        down: keys.has('s') || keys.has('arrowdown'),
        left: keys.has('a') || keys.has('arrowleft'),
        right: keys.has('d') || keys.has('arrowright'),
        zoomIn: keys.has('e'),
        zoomOut: keys.has('q'),
        fast: keys.has('shift')
      }
      const vel = velocityFromKeys(ck)
      const hasPan = vel.x !== 0 || vel.y !== 0
      const hasZoom = ck.zoomIn || ck.zoomOut
      if (hasPan || hasZoom) {
        const vp = useWorkspace.getState().workspace.viewport
        let next = vp
        if (hasPan) next = panViewport(next, vel.x, vel.y, dt, CAMERA_PAN_SPEED_PX_PER_SEC)
        if (hasZoom) {
          const cursor = cursorRef.current ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }
          next = zoomViewport(next, cursor, ck.zoomIn ? 1 : -1, dt, CAMERA_ZOOM_RATE)
        }
        useWorkspace.getState().setViewport(next)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  function onWheel(e: React.WheelEvent<HTMLDivElement>) {
    e.preventDefault()
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    if (middleDownRef.current) {
      // Botão do meio + rolar: pan + zoom juntos (como no Maestri).
      const factor = Math.exp(-e.deltaY * 0.0015)
      const newZoom = clampZoom(viewport.zoom * factor)
      let x = viewport.x - e.deltaX
      let y = viewport.y - e.deltaY
      if (newZoom !== viewport.zoom) {
        const worldX = (mx - viewport.x) / viewport.zoom
        const worldY = (my - viewport.y) / viewport.zoom
        x = mx - worldX * newZoom
        y = my - worldY * newZoom
      }
      setViewport({ x, y, zoom: newZoom })
      return
    }
    if (e.ctrlKey || e.metaKey) {
      const factor = Math.exp(-e.deltaY * 0.0015)
      const newZoom = clampZoom(viewport.zoom * factor)
      if (newZoom === viewport.zoom) return
      const worldX = (mx - viewport.x) / viewport.zoom
      const worldY = (my - viewport.y) / viewport.zoom
      setViewport({ x: mx - worldX * newZoom, y: my - worldY * newZoom, zoom: newZoom })
    } else if (e.shiftKey) {
      const horizontal = e.deltaX !== 0 ? e.deltaX : e.deltaY
      setViewport({ x: viewport.x - horizontal, y: viewport.y, zoom: viewport.zoom })
    } else {
      setViewport({ x: viewport.x - e.deltaX, y: viewport.y - e.deltaY, zoom: viewport.zoom })
    }
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button === 0 && e.target === e.currentTarget) {
      useWorkspace.getState().select(null)
      useWorkspace.getState().setConnectFrom(null)
    }
    const canPan =
      e.button === 1 ||
      (spacePressed && e.button === 0) ||
      (e.button === 0 && e.target === e.currentTarget)
    if (canPan) {
      e.preventDefault()
      panRef.current = { startX: e.clientX, startY: e.clientY, vx: viewport.x, vy: viewport.y }
      if (e.button === 1) middleDownRef.current = true
      setPanning(true)
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch {}
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = containerRef.current?.getBoundingClientRect()
    if (rect) cursorRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    if (!panRef.current) return
    const dx = e.clientX - panRef.current.startX
    const dy = e.clientY - panRef.current.startY
    setViewport({ x: panRef.current.vx + dx, y: panRef.current.vy + dy, zoom: viewport.zoom })
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (panRef.current) {
      panRef.current = null
      setPanning(false)
      middleDownRef.current = false
      try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId) } catch {}
    }
  }

  const canvasClass = `canvas${panning ? ' panning' : ''}${connectFrom ? ' connect-mode' : ''}`
  const gridSize = 16 * viewport.zoom
  const canvasStyle = {
    '--grid-opacity': effectiveGridOpacity(viewport.zoom, showGrid),
    '--grid-size': `${gridSize}px`,
    '--grid-x': `${viewport.x % gridSize}px`,
    '--grid-y': `${viewport.y % gridSize}px`
  } as React.CSSProperties

  return (
    <div
      ref={containerRef}
      className={canvasClass}
      style={canvasStyle}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="canvas-world" style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }}>
        <Connections />
        {nodes.map((node) => {
          const Comp = nodeComponent(node.type)
          return <Comp key={node.id} node={node} />
        })}
      </div>
    </div>
  )
}