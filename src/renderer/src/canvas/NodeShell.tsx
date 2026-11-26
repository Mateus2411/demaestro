import React, { useEffect, useRef, useState } from 'react'
import { useWorkspace } from '../store'
import { snapFrame } from './geometry'
import { Icon } from './Icons'
import type { CanvasNode, NodeType } from '@shared/types'
import { NODE_TITLE_MAX, normalizeNodeTitle } from '@shared/nodeNames'
import { MIN_NODE_H, MIN_NODE_W } from '@shared/types'

interface NodeShellProps {
  node: CanvasNode
  children?: React.ReactNode
}

const ICON_FOR: Record<NodeType, 'terminal' | 'note' | 'portal'> = {
  terminal: 'terminal',
  note: 'note',
  portal: 'portal'
}

export function NodeShell({ node, children }: NodeShellProps) {
  const selectedId = useWorkspace((s) => s.selectedId)
  const viewport = useWorkspace((s) => s.workspace.viewport)
  const dragRef = useRef<{ startX: number; startY: number; frame: CanvasNode['frame'] } | null>(null)
  const resizeRef = useRef<{ handle: string; startX: number; startY: number; frame: CanvasNode['frame'] } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState(node.title)

  useEffect(() => {
    const rename = () => {
      if (useWorkspace.getState().selectedId === node.id) {
        setTitleDraft(node.title)
        setEditingTitle(true)
      }
    }
    window.addEventListener('demaestro:rename-node', rename)
    return () => window.removeEventListener('demaestro:rename-node', rename)
  }, [node.id, node.title])

  const isSelected = selectedId === node.id

  function selectOrConnect() {
    const store = useWorkspace.getState()
    if (store.connectFrom && store.connectFrom !== node.id) {
      store.addConnection(store.connectFrom, node.id)
      store.setConnectFrom(null)
    } else {
      store.select(node.id)
    }
  }

  function commitTitle() {
    const title = normalizeNodeTitle(titleDraft)
    if (title && title !== node.title) useWorkspace.getState().updateNode(node.id, { title })
    else setTitleDraft(node.title)
    setEditingTitle(false)
  }

  function onHeaderPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.stopPropagation()
    selectOrConnect()
    dragRef.current = { startX: e.clientX, startY: e.clientY, frame: { ...node.frame } }
    setDragging(true)
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch {}
  }

  function onHeaderPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return
    const zoom = viewport.zoom
    const dx = (e.clientX - dragRef.current.startX) / zoom
    const dy = (e.clientY - dragRef.current.startY) / zoom
    const f = dragRef.current.frame
    useWorkspace.getState().updateNode(node.id, { frame: { x: f.x + dx, y: f.y + dy, w: f.w, h: f.h } })
  }

  function onHeaderPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return
    const current = useWorkspace.getState().workspace.nodes.find((n) => n.id === node.id)
    if (current) {
      const others = useWorkspace.getState().workspace.nodes.filter((n) => n.id !== node.id).map((n) => n.frame)
      const snapped = snapFrame(current.frame, others, 16)
      useWorkspace.getState().updateNode(node.id, { frame: snapped })
    }
    dragRef.current = null
    setDragging(false)
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId) } catch {}
  }

  function makeHandleDown(handle: string) {
    return (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation()
      selectOrConnect()
      resizeRef.current = { handle, startX: e.clientX, startY: e.clientY, frame: { ...node.frame } }
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch {}
    }
  }

  function onHandlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!resizeRef.current) return
    const { handle, startX, startY, frame } = resizeRef.current
    const zoom = viewport.zoom
    const dx = (e.clientX - startX) / zoom
    const dy = (e.clientY - startY) / zoom
    let x = frame.x
    let y = frame.y
    let w = frame.w
    let h = frame.h
    if (handle.includes('n')) { y = frame.y + dy; h = frame.h - dy }
    if (handle.includes('s')) { h = frame.h + dy }
    if (handle.includes('w')) { x = frame.x + dx; w = frame.w - dx }
    if (handle.includes('e')) { w = frame.w + dx }
    if (w < MIN_NODE_W) {
      if (handle.includes('w')) x = frame.x + frame.w - MIN_NODE_W
      w = MIN_NODE_W
    }
    if (h < MIN_NODE_H) {
      if (handle.includes('n')) y = frame.y + frame.h - MIN_NODE_H
      h = MIN_NODE_H
    }
    useWorkspace.getState().updateNode(node.id, { frame: { x, y, w, h } })
  }

  function onHandlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!resizeRef.current) return
    const current = useWorkspace.getState().workspace.nodes.find((n) => n.id === node.id)
    if (current) {
      const others = useWorkspace.getState().workspace.nodes.filter((n) => n.id !== node.id).map((n) => n.frame)
      const snapped = snapFrame(current.frame, others, 16)
      useWorkspace.getState().updateNode(node.id, { frame: snapped })
    }
    resizeRef.current = null
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId) } catch {}
  }

  const handles = ['nw', 'ne', 'sw', 'se'] as const

  return (
    <div
      className={`node ${node.type}-node${isSelected ? ' selected' : ''}${dragging ? ' dragging' : ''}`}
      style={{ left: node.frame.x, top: node.frame.y, width: node.frame.w, height: node.frame.h, zIndex: node.z }}
      onPointerDown={selectOrConnect}
    >
      <div
        className="node-header"
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={onHeaderPointerUp}
        onPointerCancel={onHeaderPointerUp}
      >
        <span className={`node-icon ${node.type}`}><Icon name={ICON_FOR[node.type]} size={13} /></span>
        {editingTitle ? (
          <input
            className="node-title-input"
            value={titleDraft}
            list="demaestro-node-names"
            maxLength={NODE_TITLE_MAX}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle()
              if (e.key === 'Escape') { setTitleDraft(node.title); setEditingTitle(false) }
            }}
            onPointerDown={(e) => e.stopPropagation()}
            autoFocus
            aria-label="Título do nó"
          />
        ) : (
          <span
            className="node-title"
            title="Duplo clique para renomear"
            onDoubleClick={(e) => { e.stopPropagation(); setTitleDraft(node.title); setEditingTitle(true) }}
          >
            {node.title}
          </span>
        )}
        {node.type === 'terminal' && <span className={`node-status ${node.status}`} title={node.status} />}
        <button
          type="button"
          className="node-close"
          title="Fechar nó"
          aria-label={`Fechar ${node.title}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            const store = useWorkspace.getState()
            store.removeNode(node.id)
            store.select(null)
            if (store.connectFrom === node.id) store.setConnectFrom(null)
          }}
        >
          <Icon name="close" size={12} />
        </button>
      </div>
      <div className="node-body">{children}</div>
      {handles.map((h) => (
        <div
          key={h}
          className={`node-handle ${h}`}
          onPointerDown={makeHandleDown(h)}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerUp}
        />
      ))}
    </div>
  )
}

export default NodeShell
