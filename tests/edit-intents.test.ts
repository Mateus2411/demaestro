import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function source(file: string): string {
  return readFileSync(resolve(__dirname, `../src/renderer/src/canvas/${file}`), 'utf8')
}

describe('edit intents from the toolbar', () => {
  it('lets the selected node shell start an inline rename', () => {
    const code = source('NodeShell.tsx')
    expect(code).toContain("'demaestro:rename-node'")
    expect(code).toContain('useWorkspace.getState().selectedId === node.id')
    expect(code).toContain('setEditingTitle(true)')
  })

  it('abre o editor do vault para a nota selecionada', () => {
    const code = source('NoteNode.tsx')
    expect(code).toContain("'demaestro:edit-node'")
    expect(code).toContain('useWorkspace.getState().selectedId === note.id')
    expect(code).toContain("'demaestro:open-note-editor'")
    expect(code).toContain('detail: { id: note.id }')
    expect(code).not.toContain('note-textarea')
  })

  it('liga o evento do editor ao diálogo com o id da nota', () => {
    const app = readFileSync(resolve(__dirname, '../src/renderer/src/App.tsx'), 'utf8')
    expect(app).toContain('demaestro:open-note-editor')
    expect(app).toContain('nodeId={editorNodeId}')
  })
})
