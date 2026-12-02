import type { YieldPageState } from './yield-page-types'
import { PAACO_APP_URL } from '../app-links'

type Props = { state: YieldPageState }

export default function YieldFaqFooter({ state }: Props) {
  return (
      <div className="oval-sheet relative z-[49] white-oval-bg pt-20 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-[#231F20]/15 mx-auto mb-10"></div>
      
            
            <section id="faq" className="pb-24 reveal-up">
              <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-12">
                  <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">Yield FAQ</span>
                  <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-[#231F20] mt-2 uppercase">
                    Everything about earning.
                  </h2>
                </div>
      
                <div className="space-y-3">
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => state.toggleFaq(0)} aria-expanded={state.openFaqs.includes(0)} aria-controls="faq-body-0" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>How often is my yield paid out and compounded?</span>
                      <span id="faq-icon-0" className="text-xl text-[#F2383A] transition-transform duration-200">{state.openFaqs.includes(0) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-0" className={`${state.openFaqs.includes(0) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Yield accrues continuously with every Circle Arc block (~380ms). As borrowers repay interest into the reserve pools, the exchange rate of your vault position increases automatically—meaning your earnings compound without requiring you to claim rewards.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => state.toggleFaq(1)} aria-expanded={state.openFaqs.includes(1)} aria-controls="faq-body-1" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>What fees apply when depositing or withdrawing?</span>
                      <span id="faq-icon-1" className="text-xl text-[#F2383A] transition-transform duration-200">{state.openFaqs.includes(1) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-1" className={`${state.openFaqs.includes(1) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Paaco Pay does not charge a monthly account fee. Standard Arc network gas fees (paid in liquid USDC) apply when you sign a deposit or withdrawal user operation, and live vault rates are quoted directly from Morpho via Circle EarnKit.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => state.toggleFaq(2)} aria-expanded={state.openFaqs.includes(2)} aria-controls="faq-body-2" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>Do I stay in control of every vault deposit and withdrawal?</span>
                      <span id="faq-icon-2" className="text-xl text-[#F2383A] transition-transform duration-200">{state.openFaqs.includes(2) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-2" className={`${state.openFaqs.includes(2) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Yes. Nothing moves automatically without your signature. You choose the Morpho vault, review the live EarnKit deposit or withdrawal quote, and authorize each action with your device passkey.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => state.toggleFaq(3)} aria-expanded={state.openFaqs.includes(3)} aria-controls="faq-body-3" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>Is there a minimum balance or lockup period?</span>
                      <span id="faq-icon-3" className="text-xl text-[#F2383A] transition-transform duration-200">{state.openFaqs.includes(3) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-3" className={`${state.openFaqs.includes(3) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Vault positions have no fixed lockup and can be withdrawn back to your wallet whenever vault liquidity is available. Keep a small amount of liquid USDC in your wallet to cover Arc network gas when withdrawing.
                    </div>
                  </div>
                </div>
              </div>
            </section>
      
            
            <footer className="relative pt-10 pb-14 bg-[#FBF9F8] border-t border-[#231F20]/[0.06] rounded-t-[3.5rem]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      
                
                <div className="relative overflow-hidden rounded-[3rem] coral-chevron-bg p-8 sm:p-12 lg:p-14 mb-16 shadow-2xl shadow-[#F2383A]/20">
                  <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                    <div className="max-w-xl">
                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-mono-tech font-bold mb-4">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                        ARC TESTNET • CIRCLE EARNKIT &amp; MORPHO
                      </div>
                      <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.04]">
                        Try passkey savings on Arc Testnet.
                      </h2>
                      <p className="text-white/85 text-base sm:text-lg mt-3 leading-relaxed">
                        Create your passkey smart account in seconds, grab testnet USDC, and test Morpho vault deposits and withdrawals on Circle Arc.
                      </p>
                    </div>
      
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 shrink-0">
                      <a href={PAACO_APP_URL} className="inline-flex items-center justify-center gap-2.5 bg-white hover:bg-[#FFF4F4] text-[#F2383A] font-bold text-sm sm:text-base px-7 py-4 rounded-full shadow-lg transition-all active:scale-95"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
                        </svg>
                        Start Earning Now
                      </a>
                      <a
                        href="#simulator" className="inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 text-white border border-white/30 font-semibold text-sm sm:text-base px-6 py-4 rounded-full transition-all"
                      >
                        Open Yield Calculator
                      </a>
                    </div>
                  </div>
                </div>
      
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-[#231F20]/[0.08]">
      
                  <div className="lg:col-span-4 space-y-5">
                    <a href="/" aria-label="Home" className="inline-flex items-center p-1.5 rounded-full hover:bg-[#F2383A]/[0.06] transition-transform hover:scale-105">
                      <img src="/paaco.png" alt="Paaco" className="w-12 h-12 shrink-0 object-contain" />
                    </a>
      
                    <p className="text-sm text-[#231F20]/65 leading-relaxed max-w-sm">
                      Passkey-secured stablecoin savings, swaps, and cross-chain transfers on Arc Testnet. Self-custodial by design.
                    </p>
      
                    <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-white border border-[#231F20]/[0.08] shadow-2xs">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F2383A] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#F2383A]"></span>
                      </span>
                      <span className="text-xs font-mono-tech font-semibold text-[#231F20]">Arc Testnet • Morpho EarnKit</span>
                    </div>
                  </div>
      
                  <div className="lg:col-span-2 space-y-3.5">
                    <h4 className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#231F20]">Yield</h4>
                    <ul className="space-y-2.5 text-sm text-[#231F20]/65">
                      <li><a href="#routing" className="hover:text-[#F2383A] transition-colors">EarnKit Routing</a></li>
                      <li><a href="#reserves" className="hover:text-[#F2383A] transition-colors">Morpho Vaults</a></li>
                      <li><a href="#simulator" className="hover:text-[#F2383A] transition-colors">Yield Simulator</a></li>
                    </ul>
                  </div>
      
                  <div className="lg:col-span-2 space-y-3.5">
                    <h4 className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#231F20]">Security</h4>
                    <ul className="space-y-2.5 text-sm text-[#231F20]/65">
                      <li><a href="#risks" className="hover:text-[#F2383A] transition-colors">Call Allowlisting</a></li>
                      <li><a href="#risks" className="hover:text-[#F2383A] transition-colors">Passkey Signing</a></li>
                      <li><a href="#risks" className="hover:text-[#F2383A] transition-colors">12-Word Recovery</a></li>
                      <li><a href="#risks" className="hover:text-[#F2383A] transition-colors">Risk Disclosures</a></li>
                    </ul>
                  </div>
      
                  <div className="lg:col-span-2 space-y-3.5">
                    <h4 className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#231F20]">Resources</h4>
                    <ul className="space-y-2.5 text-sm text-[#231F20]/65">
                      <li><a href="#faq" className="hover:text-[#F2383A] transition-colors">Yield FAQ</a></li>
                      <li><button onClick={() => state.showToast('Circle Arc Explorer: Inspect live reserve contracts onchain.')} className="hover:text-[#F2383A] transition-colors text-left">Onchain Contracts</button></li>
                      <li><a href={PAACO_APP_URL} className="hover:text-[#F2383A] transition-colors text-left">Testnet Faucet</a></li>
                    </ul>
                  </div>
      
                  <div className="lg:col-span-2 space-y-3.5">
                    <h4 className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#231F20]">Legal</h4>
                    <ul className="space-y-2.5 text-sm text-[#231F20]/65">
                      <li><button onClick={() => state.showToast('Terms of Service: Non-custodial smart account interface.')} className="hover:text-[#F2383A] transition-colors text-left">Terms of Service</button></li>
                      <li><button onClick={() => state.showToast('Privacy Policy: Zero biometric or private key collection.')} className="hover:text-[#F2383A] transition-colors text-left">Privacy Policy</button></li>
                      <li><button onClick={() => state.showToast('Risk Disclosures: Variable DeFi yields; not investment advice.')} className="hover:text-[#F2383A] transition-colors text-left">Risk Disclosures</button></li>
                    </ul>
                  </div>
      
                </div>
      
                <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#231F20]/60">
                      © 2026 Paaco Pay. Self-custodial smart wallet interface built on Circle Arc.
                    </p>
                    <p className="text-[11px] text-[#231F20]/45 max-w-2xl leading-relaxed">
                      APY figures are variable estimates based on current onchain lending utilization and are not guaranteed. Testnet prototype balances carry no real-world monetary value.
                    </p>
                  </div>
      
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="inline-flex items-center gap-1.5 bg-white border border-[#231F20]/[0.08] rounded-full px-3 py-1.5 shadow-2xs">
                      <span className="text-xs text-[#231F20]/50 font-medium">Currency:</span>
                      <select id="footer-currency-select" value={state.currencyCode} onChange={(event) => state.changeDisplayCurrency(event.currentTarget.value)} aria-label="Display currency" className="text-xs font-bold text-[#231F20] bg-transparent focus:outline-none cursor-pointer">
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="KES">KES (KSh)</option>
                      </select>
                    </div>
                  </div>
                </div>
      
              </div>
            </footer>
          </div>
  )
}
