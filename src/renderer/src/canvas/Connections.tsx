import React, { useEffect, useRef } from 'react'
import { useWorkspace } from '../store'
import type { CanvasNode } from '@shared/types'
import { createRope, stepRope, ropePath } from './rope'

type Pt = { x: number; y: number }

function center(n: CanvasNode): Pt {
  return { x: n.frame.x + n.frame.w / 2, y: n.frame.y + n.frame.h / 2 }
}

function anchor(self: CanvasNode, other: CanvasNode): Pt {
  const f = self.frame
  const target = center(other)
  const inside =
    target.x >= f.x && target.x <= f.x + f.w &&
    target.y >= f.y && target.y <= f.y + f.h

  if (!inside) {
    return {
      x: Math.min(Math.max(target.x, f.x), f.x + f.w),
      y: Math.min(Math.max(target.y, f.y), f.y + f.h)
    }
  }
  // ponto interior: empurra para a borda mais próxima
  const dl = target.x - f.x
  const dr = f.x + f.w - target.x
  const dt = target.y - f.y
  const db = f.y + f.h - target.y
  const m = Math.min(dl, dr, dt, db)
  if (m === dl) return { x: f.x, y: Math.min(Math.max(target.y, f.y), f.y + f.h) }
  if (m === dr) return { x: f.x + f.w, y: Math.min(Math.max(target.y, f.y), f.y + f.h) }
  if (m === dt) return { x: Math.min(Math.max(target.x, f.x), f.x + f.w), y: f.y }
  return { x: Math.min(Math.max(target.x, f.x), f.x + f.w), y: f.y + f.h }
}

interface RopeEntry {
  rope: ReturnType<typeof createRope>
  from: Pt
  to: Pt
}

export default function Connections(): React.ReactElement {
  const workspace = useWorkspace((s) => s.workspace)

  const pathsRef = useRef<Map<string, SVGPathElement>>(new Map())
  const ropesRef = useRef<Map<string, RopeEntry>>(new Map())

  useEffect(() => {
    let raf = 0
    let lastTime = performance.now()

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 1 / 30)
      lastTime = now

      const state = useWorkspace.getState()
      const ws = state.workspace
      const nodes = ws.nodes
      const nodeById = new Map(nodes.map((n) => [n.id, n]))
      const conns = ws.connections

      for (const c of conns) {
        const a = nodeById.get(c.from)
        const b = nodeById.get(c.to)
        if (!a || !b) continue
        const af = anchor(a, b)
        const at = anchor(b, a)

        let entry = ropesRef.current.get(c.id)
        if (!entry) {
          entry = { rope: createRope(af, at), from: af, to: at }
          ropesRef.current.set(c.id, entry)
        } else {
          const moved =
            entry.from.x !== af.x || entry.from.y !== af.y ||
            entry.to.x !== at.x || entry.to.y !== at.y
          if (moved) {
            entry.rope = createRope(af, at)
          }
          entry.from = af
          entry.to = at
          entry.rope.from = af
          entry.rope.to = at
        }

        stepRope(entry.rope, dt)
        const pathEl = pathsRef.current.get(c.id)
        if (pathEl) pathEl.setAttribute('d', ropePath(entry.rope))
      }

      // cleanup
      const ids = new Set(conns.map((c) => c.id))
      for (const id of Array.from(ropesRef.current.keys())) {
        if (!ids.has(id)) ropesRef.current.delete(id)
      }

      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <svg className="rope-svg">
      <defs>
        <filter id="rope-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g>
        {workspace.connections.map((c) => (
          <path
            key={c.id}
            ref={(el) => {
              if (el) pathsRef.current.set(c.id, el)
              else pathsRef.current.delete(c.id)
            }}
            stroke="#5b7cc7"
            strokeWidth={2}
            strokeOpacity={0.85}
            fill="none"
            filter="url(#rope-glow)"
            strokeLinecap="round"
          />
        ))}
      </g>
    </svg>
  )
}