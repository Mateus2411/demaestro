import { useWorkspace } from '../store'
import { centerFromMinimap, minimapLayout } from './visualMath'

const WIDTH = 168
const HEIGHT = 116

interface MinimapProps {
  visible: boolean
}

export function Minimap({ visible }: MinimapProps) {
  const workspace = useWorkspace((s) => s.workspace)
  const layout = minimapLayout(workspace.nodes, workspace.viewport, WIDTH, HEIGHT)

  function onClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    useWorkspace.getState().setViewport(centerFromMinimap(point, layout, workspace.viewport))
  }

  return (
    <div
      className={`minimap${visible ? '' : ' hidden'}`}
      onClick={onClick}
      role="button"
      tabIndex={visible ? 0 : -1}
      aria-label="Minimapa: clique para centralizar"
      title="Clique para centralizar"
    >
      <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <rect x={layout.viewportRect.x} y={layout.viewportRect.y} width={layout.viewportRect.w} height={layout.viewportRect.h} fill="rgba(10,132,255,.25)" stroke="#0a84ff" strokeWidth={1.5} />
        {layout.nodes.map((n) => (
          <rect
            key={n.id}
            x={n.x}
            y={n.y}
            width={n.w}
            height={n.h}
            fill="rgba(255,255,255,.5)"
            rx={2}
          />
        ))}
      </svg>
    </div>
  )
}

export default Minimap
