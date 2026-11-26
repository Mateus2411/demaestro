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

  it('lets the selected note start editing', () => {
    const code = source('NoteNode.tsx')
    expect(code).toContain("'demaestro:edit-node'")
    expect(code).toContain('useWorkspace.getState().selectedId === note.id')
    expect(code).toContain('setEditing(true)')
  })
})
