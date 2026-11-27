import { useEffect, useRef } from 'react'
import type { CanvasNode } from '@shared/types'
import type { LayerDirection } from '@shared/layers'
import { useWorkspace } from '../store'
import { ICON_META, Icon } from './Icons'

interface LayersPanelProps {
  open: boolean
  nodes: CanvasNode[]
  selectedId: string | null
  onClose(): void
  onSelect(id: string): void
  onMove(id: string, direction: LayerDirection): void
}

function nodeIcon(node: CanvasNode): 'terminal' | 'note' | 'portal' {
  return node.type === 'note' ? 'note' : node.type === 'portal' ? 'portal' : 'terminal'
}

/** Presentational panel; the connected wrapper below owns store access. */
export function LayersPanel({ open, nodes, selectedId, onClose, onSelect, onMove }: LayersPanelProps) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!open) return null

  const sorted = [...nodes].sort((a, b) => b.z - a.z)

  return (
    <section className="layers-panel" role="dialog" aria-label="Camadas">
      <header className="layers-header">
        <span className="layers-title">
          <Icon name="layers" size={14} /> Camadas
        </span>
        <button type="button" className="layers-close" onClick={onClose} aria-label="Fechar camadas" title="Fechar">
          <Icon name="close" size={13} />
        </button>
      </header>
      <div className="layers-list">
        {sorted.length === 0 ? (
          <p className="layers-empty">Nenhum nó no canvas.</p>
        ) : sorted.map((node) => {
          const icon = nodeIcon(node)
          return (
            <div
              key={node.id}
              className={`layers-row${node.id === selectedId ? ' selected' : ''}`}
              aria-current={node.id === selectedId ? 'true' : undefined}
            >
              <button
                type="button"
                className="layers-node"
                onClick={() => onSelect(node.id)}
                aria-label={`Selecionar ${node.title}`}
                title={ICON_META[icon].label}
              >
                <Icon name={icon} size={13} />
                <span className="layers-node-title">{node.title}</span>
                <span className="layers-node-z">z {node.z}</span>
              </button>
              <div className="layers-actions">
                <button
                  type="button"
                  className="layers-action"
                  onClick={() => onMove(node.id, 'front')}
                  aria-label={`Trazer ${node.title} para frente`}
                  title="Trazer para frente"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="layers-action"
                  onClick={() => onMove(node.id, 'back')}
                  aria-label={`Enviar ${node.title} para trás`}
                  title="Enviar para trás"
                >
                  ↓
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <p className="layers-hint">Frente primeiro · ↑ traz para frente · ↓ envia para trás</p>
    </section>
  )
}

export function ConnectedLayersPanel({ open, onClose }: Pick<LayersPanelProps, 'open' | 'onClose'>) {
  const nodes = useWorkspace((s) => s.workspace.nodes)
  const selectedId = useWorkspace((s) => s.selectedId)
  const select = useWorkspace((s) => s.select)
  const moveLayer = useWorkspace((s) => s.moveLayer)
  return (
    <LayersPanel
      open={open}
      nodes={nodes}
      selectedId={selectedId}
      onClose={onClose}
      onSelect={select}
      onMove={moveLayer}
    />
  )
}

export default ConnectedLayersPanel
