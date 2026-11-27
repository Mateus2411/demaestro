import { useState } from 'react'
import type { ReactElement } from 'react'
import type { VaultTreeNode } from '@shared/obsidian'
import { Icon } from './Icons'

interface VaultTreeProps {
  node: VaultTreeNode
  activeFolder?: string
  activePath?: string
  onFolder?: (path: string) => void
  onNote(note: { path: string; title: string }): void
}

export function VaultTree({
  node,
  activeFolder = '',
  activePath = '',
  onFolder,
  onNote
}: VaultTreeProps): ReactElement {
  const [expanded, setExpanded] = useState(true)

  return (
    <div className="vault-tree-branch">
      {node.path && (
        <div className="vault-tree-row">
          <button
            type="button"
            className="vault-tree-twisty"
            aria-label={`${expanded ? 'Contrair' : 'Expandir'} ${node.name}`}
            onClick={() => setExpanded((current) => !current)}
          >
            <Icon name="chevron-down" size={12} />
          </button>
          {onFolder ? (
            <button
              type="button"
              className={`vault-tree-folder${activeFolder === node.path ? ' active' : ''}`}
              onClick={() => onFolder(node.path)}
            >
              <Icon name="folder" size={13} />
              <span>{node.name}</span>
            </button>
          ) : (
            <span className="vault-folder-label">
              <Icon name="folder" size={13} />
              <span>{node.name}</span>
            </span>
          )}
        </div>
      )}
      {(node.path ? expanded : true) && (
        <div className={`vault-tree-children${node.path ? ' indented' : ''}`}>
          {node.folders.map((child) => (
            <VaultTree
              key={child.path}
              node={child}
              activeFolder={activeFolder}
              activePath={activePath}
              onFolder={onFolder}
              onNote={onNote}
            />
          ))}
          {node.notes.map((note) => (
            <button
              type="button"
              key={note.path}
              className={`vault-tree-note${activePath === note.path ? ' active' : ''}`}
              title={note.path}
              onClick={() => onNote(note)}
            >
              <Icon name="note" size={13} />
              <span>{note.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default VaultTree
