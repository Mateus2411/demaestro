import type { ReactNode } from 'react'

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(~~[^~]+~~|\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return <del key={i}>{part.slice(2, -2)}</del>
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={i}>{part.slice(1, -1)}</code>
    }
    if (part.length > 2 && (
      (part.startsWith('*') && part.endsWith('*')) ||
      (part.startsWith('_') && part.endsWith('_'))
    )) {
      return <em key={i}>{part.slice(1, -1)}</em>
    }
    return <span key={i}>{part}</span>
  })
}

function taskItem(raw: string): { checked: boolean; text: string } | null {
  const match = raw.match(/^\[([ xX])\]\s+(.*)$/)
  if (!match) return null
  return { checked: match[1].toLowerCase() === 'x', text: match[2] }
}

export function MarkdownPreview({ content }: { content: string }) {
  const lines = String(content ?? '').split('\n')
  const blocks: ReactNode[] = []
  let index = 0

  const push = (node: ReactNode) => blocks.push(node)

  while (index < lines.length) {
    const line = lines[index]

    const fence = line.match(/^```\s*([^\s`]*)\s*$/)
    if (fence) {
      const code: string[] = []
      index += 1
      while (index < lines.length && !/^```\s*$/.test(lines[index])) {
        code.push(lines[index])
        index += 1
      }
      if (index < lines.length) index += 1
      push(
        <pre key={`code-${blocks.length}`}>
          {fence[1]
            ? <code className={`language-${fence[1]}`}>{code.join('\n')}</code>
            : <code>{code.join('\n')}</code>}
        </pre>
      )
      continue
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      const children = renderInline(heading[2])
      if (level === 1) push(<h1 key={`h-${blocks.length}`}>{children}</h1>)
      else if (level === 2) push(<h2 key={`h-${blocks.length}`}>{children}</h2>)
      else if (level === 3) push(<h3 key={`h-${blocks.length}`}>{children}</h3>)
      else push(<h4 key={`h-${blocks.length}`}>{children}</h4>)
      index += 1
      continue
    }

    if (/^(?:---|\*\*\*|___)\s*$/.test(line)) {
      push(<hr key={`hr-${blocks.length}`} />)
      index += 1
      continue
    }

    if (/^>\s?/.test(line)) {
      const quotes: string[] = []
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quotes.push(lines[index].replace(/^>\s?/, ''))
        index += 1
      }
      push(
        <blockquote key={`quote-${blocks.length}`}>
          {quotes.map((quote, i) => <p key={i}>{renderInline(quote)}</p>)}
        </blockquote>
      )
      continue
    }

    const ordered = line.match(/^\d+[.)]\s+(.*)$/)
    if (ordered) {
      const items: string[] = []
      while (index < lines.length) {
        const match = lines[index].match(/^\d+[.)]\s+(.*)$/)
        if (!match) break
        items.push(match[1])
        index += 1
      }
      push(
        <ol key={`ol-${blocks.length}`}>
          {items.map((item, i) => <li key={i}>{renderInline(item)}</li>)}
        </ol>
      )
      continue
    }

    const unordered = line.match(/^[-*]\s+(.*)$/)
    if (unordered) {
      const items: string[] = []
      while (index < lines.length) {
        const match = lines[index].match(/^[-*]\s+(.*)$/)
        if (!match) break
        items.push(match[1])
        index += 1
      }
      const tasks = items.map(taskItem)
      const hasTasks = tasks.every((task) => task !== null)
      push(
        <ul key={`ul-${blocks.length}`} className={hasTasks ? 'note-tasks' : undefined}>
          {items.map((item, i) => {
            const task = tasks[i]
            return (
              <li key={i}>
                {task && <input type="checkbox" checked={task.checked} readOnly />}
                {renderInline(task ? task.text : item)}
              </li>
            )
          })}
        </ul>
      )
      continue
    }

    if (line.trim() === '') push(<br key={`br-${blocks.length}`} />)
    else push(<p key={`p-${blocks.length}`}>{renderInline(line)}</p>)
    index += 1
  }

  return <div className="note-preview">{blocks}</div>
}

export default MarkdownPreview
