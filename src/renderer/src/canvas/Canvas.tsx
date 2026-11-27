import { useEffect, useRef, useState } from 'react'
import { useWorkspace } from '../store'
import { clampZoom } from './geometry'
import { effectiveGridOpacity } from './visualMath'
import { useSettings } from '../settings'
import { shouldCaptureCanvasSpace } from '@shared/shortcuts'
import { nodeComponent } from './nodeRegistry'
import Connections from './Connections'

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

  function onWheel(e: React.WheelEvent<HTMLDivElement>) {
    e.preventDefault()
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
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
    if (e.button === 1 || (spacePressed && e.button === 0)) {
      e.preventDefault()
      panRef.current = { startX: e.clientX, startY: e.clientY, vx: viewport.x, vy: viewport.y }
      setPanning(true)
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch {}
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!panRef.current) return
    const dx = e.clientX - panRef.current.startX
    const dy = e.clientY - panRef.current.startY
    setViewport({ x: panRef.current.vx + dx, y: panRef.current.vy + dy, zoom: viewport.zoom })
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!panRef.current) return
    panRef.current = null
    setPanning(false)
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId) } catch {}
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