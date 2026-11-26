import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Icon } from '../src/renderer/src/canvas/Icons'

describe('toolbar icon weight', () => {
  it('renders the Aa glyph with a matching visual weight', () => {
    const html = renderToStaticMarkup(createElement(Icon, { name: 'text' }))
    expect(html).toContain('font-weight="600"')
    expect(html).toContain('font-size="12"')
  })

  it('renders the pencil with a heavier stroke than the base icons', () => {
    const html = renderToStaticMarkup(createElement(Icon, { name: 'pencil' }))
    expect(html).toContain('stroke-width="2"')
  })

  it('keeps the remaining icons at the reference stroke width', () => {
    const html = renderToStaticMarkup(createElement(Icon, { name: 'cursor' }))
    expect(html).toContain('stroke-width="1.7"')
  })
})
