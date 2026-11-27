import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { moveLayer } from '../src/shared/layers'
import { LayersPanel } from '../src/renderer/src/canvas/LayersPanel'
import type { CanvasNode } from '../src/shared/types'

const nodes = [
  {
    id: 'a',
    type: 'note',
    title: 'Nota A',
    frame: { x: 0, y: 0, w: 10, h: 10 },
    z: 0,
    content: '',
    stack: null,
    mode: 'edit'
  },
  {
    id: 'b',
    type: 'terminal',
    title: 'Terminal B',
    frame: { x: 0, y: 0, w: 10, h: 10 },
    z: 3,
    preset: 'shell',
    cwd: null,
    status: 'idle'
  }
] as CanvasNode[]

describe('layers panel', () => {
  it('move para frente e para trás sem z negativo', () => {
    const front = moveLayer(nodes, 'a', 'front')
    expect(front.find((n) => n.id === 'a')!.z).toBe(4)
    const back = moveLayer(nodes, 'b', 'back')
    expect(back.every((n) => n.z >= 0)).toBe(true)
    expect(back.find((n) => n.id === 'b')!.z).toBe(0)
  })

  it('ignora id inexistente', () => {
    expect(moveLayer(nodes, 'nope', 'front')).toBe(nodes)
  })

  it('renderiza a lista e as ações em ordem de z', () => {
    const html = renderToStaticMarkup(createElement(LayersPanel, {
      open: true,
      nodes,
      selectedId: 'a',
      onClose: () => {},
      onSelect: () => {},
      onMove: () => {}
    }))
    expect(html).toContain('aria-label="Camadas"')
    expect(html).toContain('Nota A')
    expect(html).toContain('Terminal B')
    expect(html).toContain('aria-current="true"')
    expect(html).toContain('Trazer para frente')
    expect(html).toContain('Enviar para trás')
    expect(html.indexOf('Terminal B')).toBeLessThan(html.indexOf('Nota A'))
  })
})
