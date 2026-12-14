import { useWorkspace } from '../store'
import { Icon } from './Icons'
import { clampZoom, worldFromScreen } from './geometry'
import { formatZoom } from './visualMath'

interface ZoomControlsProps {
  minimapOpen: boolean
  onToggleMinimap(): void
  layersOpen: boolean
  onToggleLayers(): void
}

export function ZoomControls({ minimapOpen, onToggleMinimap, layersOpen, onToggleLayers }: ZoomControlsProps) {
  const viewport = useWorkspace((s) => s.workspace.viewport)
  const setViewport = useWorkspace((s) => s.setViewport)

  function zoomTo(next: number) {
    const zoom = clampZoom(next)
    const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const world = worldFromScreen(center, viewport)
    setViewport({ x: center.x - world.x * zoom, y: center.y - world.y * zoom, zoom })
  }

  return (
    <div className="zoom-dock">
      <button
        type="button"
        className={`dock-icon${layersOpen ? ' active' : ''}`}
        onClick={onToggleLayers}
        title="Mostrar/ocultar camadas"
        aria-label="Mostrar ou ocultar camadas"
        aria-pressed={layersOpen}
      >
        <Icon name="layers" size={15} />
      </button>
      <button
        type="button"
        className={`dock-icon${minimapOpen ? ' active' : ''}`}
        onClick={onToggleMinimap}
        title="Mostrar/ocultar minimapa"
        aria-label="Mostrar ou ocultar minimapa"
        aria-pressed={minimapOpen}
      >
        <Icon name="map" size={15} />
      </button>
      <span className="dock-separator" aria-hidden="true" />
      <div className="zoom-group" role="group" aria-label="Zoom">
        <button type="button" className="dock-icon" onClick={() => zoomTo(viewport.zoom / 1.25)} title="Reduzir zoom" aria-label="Reduzir zoom">
          <Icon name="minus" size={13} />
        </button>
        <span className="zoom-value">{formatZoom(viewport.zoom)}</span>
        <button type="button" className="dock-icon" onClick={() => zoomTo(viewport.zoom * 1.25)} title="Aumentar zoom" aria-label="Aumentar zoom">
          <Icon name="plus" size={13} />
        </button>
      </div>
    </div>
  )
}

export default ZoomControls
