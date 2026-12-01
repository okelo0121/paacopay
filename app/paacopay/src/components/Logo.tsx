export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <img src={`${import.meta.env.BASE_URL}paaco.png`} alt="" aria-hidden="true" width={size} height={size} className="shrink-0 object-contain" />
  )
}

export function Logo({ height = 30 }: { height?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2" role="img" aria-label="paaco pay">
      <LogoMark size={height} />
      <span className="font-bold leading-none tracking-[-1.2px]" style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: height * 0.83 }}>
        paaco <span className="text-[#ff3b3b]">pay</span>
      </span>
    </span>
  )
}
