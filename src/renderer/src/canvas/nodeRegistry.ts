import type { ComponentType } from 'react'
import type { CanvasNode, NodeType } from '@shared/types'
import { TerminalNode } from './TerminalNode'
import { NoteNode } from './NoteNode'
import { PortalNode } from './PortalNode'

export function nodeComponent(type: NodeType): ComponentType<{ node: CanvasNode }> {
  switch (type) {
    case 'terminal':
      return TerminalNode as ComponentType<{ node: CanvasNode }>
    case 'note':
      return NoteNode as ComponentType<{ node: CanvasNode }>
    case 'portal':
      return PortalNode as ComponentType<{ node: CanvasNode }>
    default:
      return TerminalNode as ComponentType<{ node: CanvasNode }>
  }
}