export interface RopePoint {
  x: number
  y: number
}

export interface Rope {
  points: RopePoint[]
  prev: RopePoint[]
  rest: number
  from: RopePoint
  to: RopePoint
}

export function createRope(
  from: { x: number; y: number },
  to: { x: number; y: number },
  segments: number = 21
): Rope {
  const n = Math.max(2, Math.floor(segments))
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dist = Math.hypot(dx, dy) || 1
  const rest = dist / (n - 1)
  const sag = dist * 0.12

  const points: RopePoint[] = []
  const prev: RopePoint[] = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const x = from.x + dx * t
    const y = from.y + dy * t + sag * Math.sin(Math.PI * t)
    points.push({ x, y })
    prev.push({ x, y })
  }
  points[0] = { x: from.x, y: from.y }
  points[n - 1] = { x: to.x, y: to.y }
  prev[0] = { x: from.x, y: from.y }
  prev[n - 1] = { x: to.x, y: to.y }

  return {
    points,
    prev,
    rest,
    from: { x: from.x, y: from.y },
    to: { x: to.x, y: to.y }
  }
}

export function stepRope(rope: Rope, dt: number): void {
  const clampedDt = Math.min(dt, 1 / 30)
  const damping = 0.98
  const gravity = 900
  const n = rope.points.length

  const substeps = 12
  const h = clampedDt / substeps

  for (let s = 0; s < substeps; s++) {
    // fixar extremidades
    rope.points[0].x = rope.from.x
    rope.points[0].y = rope.from.y
    rope.points[n - 1].x = rope.to.x
    rope.points[n - 1].y = rope.to.y
    rope.prev[0].x = rope.from.x
    rope.prev[0].y = rope.from.y
    rope.prev[n - 1].x = rope.to.x
    rope.prev[n - 1].y = rope.to.y

    // Verlet
    for (let i = 1; i < n - 1; i++) {
      const p = rope.points[i]
      const pr = rope.prev[i]
      const vx = (p.x - pr.x) * damping
      const vy = (p.y - pr.y) * damping
      const newX = p.x + vx
      const newY = p.y + vy + gravity * h * h
      rope.prev[i] = { x: p.x, y: p.y }
      p.x = newX
      p.y = newY
    }

    // constraints (3 iterações)
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < n - 1; i++) {
        const a = rope.points[i]
        const b = rope.points[i + 1]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dist = Math.hypot(dx, dy) || 1e-9
        const diff = (dist - rope.rest) / dist
        const fixedA = i === 0
        const fixedB = i + 1 === n - 1
        const factorA = fixedA ? 0 : (fixedB ? 1 : 0.5)
        const factorB = fixedB ? 0 : (fixedA ? 1 : 0.5)
        a.x += dx * diff * factorA
        a.y += dy * diff * factorA
        b.x -= dx * diff * factorB
        b.y -= dy * diff * factorB
      }
      rope.points[0].x = rope.from.x
      rope.points[0].y = rope.from.y
      rope.points[n - 1].x = rope.to.x
      rope.points[n - 1].y = rope.to.y
      rope.prev[0].x = rope.from.x
      rope.prev[0].y = rope.from.y
      rope.prev[n - 1].x = rope.to.x
      rope.prev[n - 1].y = rope.to.y
    }
  }
}

export function ropePath(rope: Rope): string {
  const pts = rope.points
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`
  let d = `M ${pts[0].x} ${pts[0].y}`
  const last = pts.length - 1
  for (let i = 0; i < last; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(last, i + 2)]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`
  }
  return d
}