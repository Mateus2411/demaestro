interface BrandMarkProps {
  size?: number
  className?: string
}

/**
 * Small terminal-prompt mark used to anchor the app identity in the sidebar
 * and the empty canvas. Mirrors the dark navy / blue / yellow app icon.
 */
export function BrandMark({ size = 20, className }: BrandMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="24" height="24" rx="7" fill="#111827" />
      <path
        d="M6.5 8.5 L10.2 12 L6.5 15.5"
        stroke="#5aa9ff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="12.4" y="13.4" width="5.6" height="2.6" rx="1.3" fill="#ffd60a" />
    </svg>
  )
}

export default BrandMark
