export const NODE_NAME_SUGGESTIONS: readonly string[] = [
  'Orquestrador',
  'Searcher',
  'Pesquisador',
  'Executor',
  'Revisor',
  'Coletor',
  'Principal'
]

export const NODE_TITLE_MAX = 80

/** Keeps a node title single-line, printable and short enough for a header. */
export function normalizeNodeTitle(input: unknown): string {
  const text = input === undefined || input === null ? '' : String(input)
  return text
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NODE_TITLE_MAX)
    .trim()
}

/** Resolves a node by id, exact/pretty title or unique prefix. */
export function resolveNodeTarget<T extends { id: string; title: string }>(
  nodes: T[],
  target: string
): { node?: T; error?: string } {
  const wanted = String(target ?? '')
  const lower = wanted.toLowerCase()
  const find = (predicate: (node: T) => boolean) => nodes.filter(predicate)
  const ambiguous = (matches: T[]) =>
    `nó ambíguo: "${wanted}" (${matches.map((node) => `${node.id} (${node.title})`).join(', ')})`

  let matches = find((node) => node.id === wanted)
  if (matches.length === 1) return { node: matches[0] }
  if (matches.length > 1) return { error: ambiguous(matches) }

  matches = find((node) => node.title === wanted)
  if (matches.length === 1) return { node: matches[0] }
  if (matches.length > 1) return { error: ambiguous(matches) }

  matches = find((node) => node.title.toLowerCase() === lower)
  if (matches.length === 1) return { node: matches[0] }
  if (matches.length > 1) return { error: ambiguous(matches) }

  matches = find((node) => node.id.toLowerCase().startsWith(lower) || node.title.toLowerCase().startsWith(lower))
  if (matches.length === 1) return { node: matches[0] }
  if (matches.length > 1) return { error: ambiguous(matches) }

  const available = nodes.map((node) => node.title).join(', ')
  return { error: `nó não encontrado: "${wanted}"${available ? ` (disponíveis: ${available})` : ''}` }
}
