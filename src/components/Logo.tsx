/** paaco pay wordmark: a red coin mark followed by the name. Pure SVG, scales with its height. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="15" fill="#ff3b3b" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="#fff" strokeWidth="2.6" />
      <rect x="14.7" y="9" width="2.6" height="14" rx="1.3" fill="#fff" />
    </svg>
  )
}

export function Logo({ height = 30 }: { height?: number }) {
  return (
    <svg height={height} viewBox="0 0 150 32" role="img" aria-label="paaco pay" className="shrink-0">
      <circle cx="16" cy="16" r="15" fill="#ff3b3b" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="#fff" strokeWidth="2.6" />
      <rect x="14.7" y="9" width="2.6" height="14" rx="1.3" fill="#fff" />
      <text
        x="38"
        y="23.5"
        fontFamily="'Space Grotesk', sans-serif"
        fontWeight="700"
        fontSize="25"
        letterSpacing="-1.2"
        fill="#0b0b0b"
      >
        paaco <tspan fill="#ff3b3b">pay</tspan>
      </text>
    </svg>
  )
}
