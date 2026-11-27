import { create } from 'zustand'
import type { CanvasNode, Connection, Viewport, Workspace } from '../../shared/types'
import type { LayerDirection } from '../../shared/layers'
import { moveLayer } from '../../shared/layers'
import { createEmptyWorkspace, cryptoRandomId } from '../../shared/workspace'

export interface StoreState {
  workspace: Workspace
  startupNodeIds: string[]
  selectedId: string | null
  connectFrom: string | null
  setWorkspace(ws: Workspace): void
  setStartupNodeIds(ids: string[]): void
  addNode(node: CanvasNode): void
  updateNode(id: string, patch: Partial<CanvasNode>): void
  removeNode(id: string): void
  addConnection(from: string, to: string): void
  removeConnection(id: string): void
  setViewport(v: Viewport): void
  select(id: string | null): void
  setConnectFrom(id: string | null): void
  moveLayer(id: string, direction: LayerDirection): void
}

export const useWorkspace = create<StoreState>()((set) => ({
  workspace: createEmptyWorkspace(),
  startupNodeIds: [],
  selectedId: null,
  connectFrom: null,

  setWorkspace: (ws) => set({ workspace: ws }),
  setStartupNodeIds: (ids) => set({ startupNodeIds: [...ids] }),

  addNode: (node) =>
    set((state) => ({
      workspace: {
        ...state.workspace,
        nodes: [...state.workspace.nodes, node],
      },
    })),

  updateNode: (id, patch) =>
    set((state) => ({
      workspace: {
        ...state.workspace,
        nodes: state.workspace.nodes.map((n) => {
          if (n.id !== id) return n
          return { ...n, ...patch, type: n.type } as CanvasNode
        }),
      },
    })),

  removeNode: (id) =>
    set((state) => ({
      workspace: {
        ...state.workspace,
        nodes: state.workspace.nodes.filter((n) => n.id !== id),
        connections: state.workspace.connections.filter(
          (c) => c.from !== id && c.to !== id,
        ),
      },
    })),

  addConnection: (from, to) =>
    set((state) => {
      const exists = state.workspace.connections.some(
        (c) => c.from === from && c.to === to,
      )
      if (exists) return state
      const connection: Connection = {
        id: cryptoRandomId(),
        from,
        to,
      }
      return {
        workspace: {
          ...state.workspace,
          connections: [...state.workspace.connections, connection],
        },
      }
    }),

  removeConnection: (id) =>
    set((state) => ({
      workspace: {
        ...state.workspace,
        connections: state.workspace.connections.filter((c) => c.id !== id),
      },
    })),

  setViewport: (v) =>
    set((state) => ({
      workspace: { ...state.workspace, viewport: v },
    })),

  select: (id) =>
    set((state) => {
      if (!id) return { selectedId: null }
      const maxZ = Math.max(0, ...state.workspace.nodes.map((n) => n.z))
      return {
        selectedId: id,
        workspace: {
          ...state.workspace,
          nodes: state.workspace.nodes.map((n) => {
            if (n.id !== id) return n
            const hasHigher = state.workspace.nodes.some(
              (other) => other.id !== id && other.z >= n.z,
            )
            return hasHigher ? { ...n, z: maxZ + 1 } : n
          }),
        },
      }
    }),

  setConnectFrom: (id) => set({ connectFrom: id }),

  moveLayer: (id, direction) =>
    set((state) => ({
      workspace: {
        ...state.workspace,
        nodes: moveLayer(state.workspace.nodes, id, direction),
      },
    })),
}))