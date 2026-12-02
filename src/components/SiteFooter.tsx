import { PAACO_APP_URL, PAACO_X_URL } from '../app-links'
import type { DisplayCurrencyCode } from './yield-page-types'

type Props = {
  variant: 'home' | 'yield'
  currencyCode: DisplayCurrencyCode
  changeDisplayCurrency: (code: string) => void
  showToast: (message: string) => void
}

export default function SiteFooter({
  variant,
  currencyCode,
  changeDisplayCurrency,
  showToast,
}: Props) {
  const isYield = variant === 'yield'
  const homeAnchor = (anchor: string) => (isYield ? `/${anchor}` : anchor)

  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-white via-[#FBF9F8] to-[#FFF4F4] text-[#231F20] border-t border-[#F2383A]/15 rounded-t-[3.5rem] pt-12 sm:pt-16">
      {/* Subtle soft red ambient glow at the bottom edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-[radial-gradient(ellipse_at_bottom,rgba(242,56,58,0.10),transparent_70%)]"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Signature Coral Red CTA Card */}
        <div className="relative overflow-hidden rounded-[2.75rem] sm:rounded-[3rem] coral-chevron-bg p-8 sm:p-12 lg:p-14 mb-16 shadow-2xl shadow-[#F2383A]/20">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.04]">
                {isYield
                  ? 'Try passkey savings on Arc Testnet.'
                  : 'Your passkey wallet on Circle Arc.'}
              </h2>
              <p className="text-white/90 text-base sm:text-lg mt-3 leading-relaxed">
                {isYield
                  ? 'Create your passkey smart account in seconds, grab testnet USDC, and test Morpho vault deposits and withdrawals on Circle Arc.'
                  : 'Create a biometric smart account on Arc Testnet, back it up with a 12-word recovery phrase, and test USDC & EURC transfers in seconds.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 shrink-0">
              <a
                href={PAACO_APP_URL}
                className="inline-flex items-center justify-center gap-2.5 bg-white hover:bg-[#FFF4F4] text-[#F2383A] font-bold text-sm sm:text-base px-7 py-4 rounded-full shadow-lg transition-all active:scale-95"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4"
                  />
                </svg>
                {isYield ? 'Start Earning Now' : 'Create Passkey Account'}
              </a>
              <a
                href={isYield ? '#simulator' : '/yield'}
                className="inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 text-white border border-white/35 font-semibold text-sm sm:text-base px-6 py-4 rounded-full transition-all"
              >
                {isYield ? 'Open Yield Calculator' : 'Explore Yield'}
              </a>
            </div>
          </div>
        </div>

        {/* Main Footer Grid: Brand + 3 Clean Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 pb-14 border-b border-[#F2383A]/12">
          <div className="lg:col-span-5 space-y-5">
            <a
              href="/"
              aria-label="Paaco Pay Home"
              className="inline-flex items-center rounded-full transition-transform hover:scale-105 focus:outline-none"
            >
              <img src="/paaco.png" alt="Paaco Pay" className="w-24 h-24 shrink-0 object-contain" />
            </a>

            <p className="text-sm text-[#231F20]/70 leading-relaxed max-w-sm">
              Self-custodial stablecoin savings, swaps, and cross-chain transfers on Circle Arc—secured by your device passkey.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 bg-white border border-[#F2383A]/20 rounded-full px-4 py-2 shadow-2xs">
                <span className="text-xs text-[#231F20]/55 font-medium">Display currency:</span>
                <select
                  id="footer-currency-select"
                  value={currencyCode}
                  onChange={(event) => changeDisplayCurrency(event.currentTarget.value)}
                  aria-label="Display currency"
                  className="text-xs font-bold text-[#F2383A] bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="USD" className="bg-white text-[#231F20]">USD ($)</option>
                  <option value="EUR" className="bg-white text-[#231F20]">EUR (€)</option>
                  <option value="KES" className="bg-white text-[#231F20]">KES (KSh)</option>
                </select>
              </div>

              <a
                href={PAACO_X_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Paaco Pay on X (@paacopay)"
                className="inline-flex items-center gap-2 bg-white hover:bg-[#FFF4F4] border border-[#F2383A]/20 hover:border-[#F2383A]/40 rounded-full px-4 py-2 shadow-2xs text-xs font-bold text-[#231F20] hover:text-[#F2383A] transition-colors"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
                <span>@paacopay</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div className="space-y-4">
              <h4 className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">
                Product
              </h4>
              <ul className="space-y-3 text-sm text-[#231F20]/75">
                <li>
                  <a href={PAACO_APP_URL} className="hover:text-[#F2383A] transition-colors">
                    Launch App
                  </a>
                </li>
                <li>
                  <a href="/yield" className="hover:text-[#F2383A] transition-colors">
                    Yield Simulator
                  </a>
                </li>
                <li>
                  <a href={homeAnchor('#how-it-works')} className="hover:text-[#F2383A] transition-colors">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href={homeAnchor('#features')} className="hover:text-[#F2383A] transition-colors">
                    Capabilities
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-[#F2383A] transition-colors">
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h4 className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">
                Network
              </h4>
              <ul className="space-y-3 text-sm text-[#231F20]/75">
                <li>
                  <a href={isYield ? '#risks' : '#security'} className="hover:text-[#F2383A] transition-colors">
                    Passkey Security
                  </a>
                </li>
                <li>
                  <a href={isYield ? '#routing' : '#security'} className="hover:text-[#F2383A] transition-colors">
                    {isYield ? 'EarnKit Routing' : '12-Word Recovery'}
                  </a>
                </li>
                <li>
                  <a
                    href="https://testnet.arcscan.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F2383A] transition-colors"
                  >
                    Arc Testnet Explorer
                  </a>
                </li>
                <li>
                  <a
                    href="https://faucet.circle.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F2383A] transition-colors"
                  >
                    Circle Testnet Faucet
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-4 col-span-2 sm:col-span-1">
              <h4 className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">
                Legal
              </h4>
              <ul className="space-y-3 text-sm text-[#231F20]/75">
                <li>
                  <button
                    onClick={() =>
                      showToast('Terms of Service: Self-custodial smart account interface for Circle Arc.')
                    }
                    className="hover:text-[#F2383A] transition-colors text-left"
                  >
                    Terms of Service
                  </button>
                </li>
                <li>
                  <button
                    onClick={() =>
                      showToast('Privacy Policy: Zero tracking or custody of private keys or biometric data.')
                    }
                    className="hover:text-[#F2383A] transition-colors text-left"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    onClick={() =>
                      showToast('Risk Disclosures: Variable DeFi yields; Arc Testnet balances carry no real value.')
                    }
                    className="hover:text-[#F2383A] transition-colors text-left"
                  >
                    Risk Disclosures
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Testnet Disclosure */}
        <div className="pt-8 pb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs font-medium text-[#231F20]/65">
            © 2026 Paaco Pay. Self-custodial smart wallet interface built on Circle Arc.
          </p>
          <p className="text-[11px] text-[#231F20]/50 max-w-xl sm:text-right leading-relaxed">
            Arc Testnet prototype balances carry no real-world monetary value. APY figures are illustrative estimates and not guaranteed.
          </p>
        </div>
      </div>

      {/* Signature Edge-to-Edge Red-Tinted Brand Wordmark */}
      <div
        aria-hidden="true"
        className="w-full overflow-hidden select-none pointer-events-none pt-2 sm:pt-4 relative z-10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="block font-black uppercase tracking-[-0.045em] leading-[0.82] whitespace-nowrap text-[14.5vw] sm:text-[13.5vw] xl:text-[11.2rem] bg-gradient-to-b from-[#F2383A]/[0.18] via-[#F2383A]/[0.09] to-[#F2383A]/[0.02] bg-clip-text text-transparent -mb-3 sm:-mb-6 lg:-mb-9">
            PAACO PAY
          </span>
        </div>
      </div>
    </footer>
  )
}
