import type { SVGProps } from 'react'

export type IconName =
  | 'cursor' | 'terminal' | 'note' | 'portal' | 'link' | 'close'
  | 'chevron-left' | 'chevron-right' | 'chevron-down' | 'reload' | 'map' | 'minus' | 'plus'
  | 'copy' | 'trash' | 'folder' | 'globe' | 'clock'
  | 'search' | 'panel' | 'target' | 'layers'
  | 'paperclip' | 'text' | 'pencil' | 'settings' | 'help'

interface IconMeta {
  label: string
  path: string
  text?: string
}

export const ICON_META: Record<IconName, IconMeta> = {
  cursor: { label: 'Selecionar', path: 'M4 2.5 L4 19 L8.6 14.6 L11.5 21 L14 19.8 L11.2 13.6 L17.5 13.2 Z' },
  terminal: { label: 'Terminal', path: 'M3 5.5 h18 v13 H3 Z M7 10 l3 2.5 -3 2.5 M12.5 15 h4' },
  note: { label: 'Nota', path: 'M5 3.5 h14 v17 H5 Z M8.5 8 h7 M8.5 12 h7 M8.5 16 h4' },
  portal: { label: 'Portal', path: 'M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0 -18 Z M3.5 12 h17 M12 3 c3 3 3 15 0 18 M12 3 c-3 3 -3 15 0 18' },
  link: { label: 'Conectar', path: 'M10 14 a4 4 0 0 0 5.7 0 l2.3 -2.3 a4 4 0 0 0 -5.7 -5.7 L11 7.3 M14 10 a4 4 0 0 0 -5.7 0 L6 12.3 a4 4 0 0 0 5.7 5.7 L13 16.7' },
  close: { label: 'Fechar', path: 'M6 6 l12 12 M18 6 L6 18' },
  'chevron-left': { label: 'Voltar', path: 'M14.5 5 L8 12 l6.5 7' },
  'chevron-right': { label: 'Avançar', path: 'M9.5 5 L16 12 l-6.5 7' },
  'chevron-down': { label: 'Expandir', path: 'M5 9 l7 7 7 -7' },
  reload: { label: 'Recarregar', path: 'M19 8 a8 8 0 1 0 1 7 M19 3 v5 h-5' },
  map: { label: 'Minimapa', path: 'M3 6.5 l6 -3 6 3 6 -3 v14 l-6 3 -6 -3 -6 3 Z M9 3.5 v14 M15 6.5 v14' },
  minus: { label: 'Reduzir zoom', path: 'M5 12 h14' },
  plus: { label: 'Aumentar zoom', path: 'M12 5 v14 M5 12 h14' },
  copy: { label: 'Duplicar', path: 'M8 8 h11 v11 H8 Z M5 16 H4 V5 h11 v1' },
  trash: { label: 'Excluir', path: 'M5 7 h14 M9 7 V4.5 h6 V7 M6.5 7 l1 12.5 h9 L17.5 7 M10 10.5 v6 M14 10.5 v6' },
  folder: { label: 'Diretório', path: 'M3 7 h6 l2 2 h10 v10 H3 Z' },
  globe: { label: 'Endereço', path: 'M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0 -18 Z M3.5 12 h17 M12 3 c3 3 3 15 0 18 M12 3 c-3 3 -3 15 0 18' },
  clock: { label: 'Recentes', path: 'M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0 -18 Z M12 7 v5 l3.5 2' },
  search: { label: 'Buscar', path: 'M10.5 4 a6.5 6.5 0 1 0 0 13 a6.5 6.5 0 0 0 0 -13 Z M15.5 15.5 L20 20' },
  panel: { label: 'Painel', path: 'M4 5 h16 v14 H4 Z M9 5 v14' },
  target: { label: 'Restaurar zoom', path: 'M12 3 v4 M12 17 v4 M3 12 h4 M17 12 h4 M12 8 a4 4 0 1 0 0 8 a4 4 0 0 0 0 -8 Z' },
  layers: { label: 'Camadas', path: 'M12 3 L3 8 l9 5 9 -5 Z M3 12 l9 5 9 -5 M3 16 l9 5 9 -5' },
  paperclip: { label: 'Anexar', path: 'M15.5 8.5 L8 16 a3.5 3.5 0 0 0 5 5 l8 -8 a5 5 0 0 0 -7 -7 l-8 8 a3 3 0 0 0 4 4 l7 -7' },
  text: { label: 'Texto', path: '', text: 'Aa' },
  pencil: { label: 'Editar', path: 'M4 20 l4 -1 11 -11 -3 -3 L5 16 Z M16 5 l3 3' },
  settings: { label: 'Configurações', path: 'M12 8 a4 4 0 1 0 0 8 a4 4 0 0 0 0 -8 Z M12 2 v3 M12 19 v3 M2 12 h3 M19 12 h3 M4.9 4.9 L7 7 M17 17 l2.1 2.1 M19.1 4.9 L17 7 M7 17 l-2.1 2.1' },
  help: { label: 'Ajuda', path: 'M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0 -18 Z M9.7 9.3 a2.4 2.4 0 1 1 3.1 2.3 c-.8 .3 -1.1 .8 -1.1 1.6 M12 16.7 h.01' }
}

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName
  size?: number
}

export function Icon({ name, size = 16, ...rest }: IconProps) {
  const meta = ICON_META[name]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'pencil' ? 2 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={meta.label}
      focusable="false"
      {...rest}
    >
      {meta.path && <path d={meta.path} />}
      {meta.text && (
        <text x="12" y="16.5" textAnchor="middle" fontSize="12" fontWeight={600} fontFamily="Georgia, serif" fill="currentColor" stroke="none">
          {meta.text}
        </text>
      )}
    </svg>
  )
}

export default Icon
