import { PAACO_APP_URL } from '../app-links'

export default function MainSiteHeader() {
  const isYieldPage = window.location.pathname.replace(/\/+$/, '') === '/yield'
  const homeAnchor = (anchor: string) => isYieldPage ? `/${anchor}` : anchor

  return (
    <>
      <header id="main-header" className="sticky top-0 z-50 bg-[#FBF9F8]/85 backdrop-blur-xl border-b border-[#231F20]/[0.06] transition-all duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
            <a href="/" aria-label="Home" className="inline-flex items-center rounded-full hover:bg-[#F2383A]/[0.06] transition-transform hover:scale-105 focus:outline-none">
              <img src="/paaco.png" alt="Paaco" className="w-20 h-20 shrink-0 object-cover" />
            </a>
      
            <nav className="hidden md:flex items-center gap-8 text-[15px] font-medium text-[#231F20]/75">
              <a href={homeAnchor('#how-it-works')} className="hover:text-[#F2383A] transition-colors">How it works</a>
              <a href={homeAnchor('#features')} className="hover:text-[#F2383A] transition-colors">Capabilities</a>
              <a href="/yield" aria-current={isYieldPage ? 'page' : undefined} className="hover:text-[#F2383A] transition-colors">Yield</a>
              <a href={homeAnchor('#security')} className="hover:text-[#F2383A] transition-colors">Architecture</a>
              <a href={homeAnchor('#faq')} className="hover:text-[#F2383A] transition-colors">FAQ</a>
            </nav>
      
            <div className="flex items-center gap-3">
              <a href={PAACO_APP_URL} className="hidden sm:inline-flex text-sm font-semibold text-[#231F20]/80 hover:text-[#F2383A] px-4 py-2.5 rounded-full transition-colors">
                Sign in
              </a>
              <a href={PAACO_APP_URL} className="bg-[#F2383A] hover:bg-[#DC2626] text-white text-sm font-semibold px-6 py-3 rounded-full shadow-md shadow-[#F2383A]/25 transition-all active:scale-95">
                Launch App
              </a>
            </div>
          </div>
        </header>
    </>
  )
}
