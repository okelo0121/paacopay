type Props = { message: string }

export default function SiteToast({ message }: Props) {
  return (
    <div
      id="toast-banner"
      role="status"
      aria-live="polite"
      className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#F2383A] text-white text-xs sm:text-sm font-semibold px-5 py-3 rounded-full shadow-xl border border-white/20 ${message ? '' : 'hidden'}`}
    >
      {message}
    </div>
  )
}
