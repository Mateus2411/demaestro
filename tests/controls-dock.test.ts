import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ZoomControls } from '../src/renderer/src/canvas/ZoomControls'

function dockMarkup(): string {
  return renderToStaticMarkup(createElement(ZoomControls, {
    minimapOpen: false,
    onToggleMinimap() {},
    layersOpen: false,
    onToggleLayers() {}
  }))
}

describe('inline controls dock', () => {
  it('uses compact icon buttons instead of a circular map toggle and zoom pill', () => {
    const html = dockMarkup()
    expect(html).toContain('class="dock-icon')
    expect(html).not.toContain('zoom-pill')
    expect(html).not.toContain('map-toggle')
  })

  it('keeps the layers, minimap, zoom and percentage controls visible', () => {
    const html = dockMarkup()
    expect(html).toContain('aria-label="Mostrar ou ocultar camadas"')
    expect(html).toContain('aria-label="Mostrar ou ocultar minimapa"')
    expect(html).toContain('aria-label="Reduzir zoom"')
    expect(html).toContain('aria-label="Aumentar zoom"')
    expect(html).toContain('100%')
  })
})
