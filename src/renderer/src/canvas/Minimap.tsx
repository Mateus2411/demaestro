import { useWorkspace } from '../store'

export function Minimap() {
  const workspace = useWorkspace((s) => s.workspace)
  const nodes = workspace.nodes
  const viewport = workspace.viewport

  const viewW = window.innerWidth
  const viewH = window.innerHeight
  const viewRect = { x: -viewport.x / viewport.zoom, y: -viewport.y / viewport.zoom, w: viewW / viewport.zoom, h: viewH / viewport.zoom }

  let minX = viewRect.x
  let minY = viewRect.y
  let maxX = viewRect.x + viewRect.w
  let maxY = viewRect.y + viewRect.h
  for (const n of nodes) {
    minX = Math.min(minX, n.frame.x)
    minY = Math.min(minY, n.frame.y)
    maxX = Math.max(maxX, n.frame.x + n.frame.w)
    maxY = Math.max(maxY, n.frame.y + n.frame.h)
  }
  const worldW = Math.max(1, maxX - minX)
  const worldH = Math.max(1, maxY - minY)
  const scale = Math.min(190 / worldW, 128 / worldH)
  const offX = (190 - worldW * scale) / 2 - minX * scale
  const offY = (128 - worldH * scale) / 2 - minY * scale

  return (
    <div className="minimap">
      <svg width={190} height={128} viewBox="0 0 190 128">
        {nodes.map((n) => (
          <rect
            key={n.id}
            x={n.frame.x * scale + offX}
            y={n.frame.y * scale + offY}
            width={Math.max(2, n.frame.w * scale)}
            height={Math.max(2, n.frame.h * scale)}
            fill="#2a3242"
            stroke="#4b5a78"
            strokeWidth={1}
            rx={2}
          />
        ))}
        <rect
          x={viewRect.x * scale + offX}
          y={viewRect.y * scale + offY}
          width={viewRect.w * scale}
          height={viewRect.h * scale}
          fill="none"
          stroke="#6d8cff"
          strokeWidth={1.5}
        />
      </svg>
    </div>
  )
}