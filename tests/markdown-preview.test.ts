import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MarkdownPreview } from '../src/renderer/src/canvas/MarkdownPreview'

describe('markdown preview', () => {
  it('renderiza hierarquia, listas, citação, código e tarefas', () => {
    const html = renderToStaticMarkup(createElement(MarkdownPreview, {
      content: '# Título\n\n## Seção\n\nTexto **forte** e `código`.\n\n1. primeiro\n2. segundo\n\n> citação\n\n```js\nconst a = 1\n```\n\n---\n\n- [x] pronto\n- [ ] pendente'
    }))
    expect(html).toContain('<h1>')
    expect(html).toContain('<h2>')
    expect(html).toContain('<strong>forte</strong>')
    expect(html).toContain('<ol>')
    expect(html).toContain('<blockquote>')
    expect(html).toContain('<pre><code')
    expect(html).toContain('<hr')
    expect(html).toContain('type="checkbox"')
  })

  it('não transforma HTML arbitrário em elementos', () => {
    const html = renderToStaticMarkup(createElement(MarkdownPreview, {
      content: '<script>alert(1)</script>'
    }))
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })
})
