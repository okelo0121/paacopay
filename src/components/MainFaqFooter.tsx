import type { MainSiteState } from './main-site-types'
import { PAACO_APP_URL } from '../app-links'

type Props = { site: MainSiteState }

export default function MainFaqFooter({ site }: Props) {
  return (
      <div className="oval-sheet relative z-[49] white-oval-bg pt-20 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-[#231F20]/15 mx-auto mb-10"></div>
      
            
            <section id="faq" className="pb-24 reveal-up">
              <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-12">
                  <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">FAQ</span>
                  <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-[#231F20] mt-2 uppercase">
                    Questions? Answers.
                  </h2>
                </div>
      
                <div className="space-y-3" id="faq-container">
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => site.toggleFaq(0)} aria-expanded={site.openFaqs.includes(0)} aria-controls="faq-body-0" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>What is a passkey wallet and how does it work without a seed phrase?</span>
                      <span id="faq-icon-0" className="text-xl text-[#F2383A] transition-transform duration-200">{site.openFaqs.includes(0) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-0" className={`${site.openFaqs.includes(0) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      A passkey uses your device's built-in biometric hardware (Face ID, Touch ID, or Windows Hello) to generate a cryptographic keypair stored securely in your device's enclave. Your smart account verifies those signatures directly onchain—meaning you never have to write down or risk losing a 12-word recovery phrase.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => site.toggleFaq(1)} aria-expanded={site.openFaqs.includes(1)} aria-controls="faq-body-1" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>How does Autodeposit work, and can I withdraw anytime?</span>
                      <span id="faq-icon-1" className="text-xl text-[#F2383A] transition-transform duration-200">{site.openFaqs.includes(1) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-1" className={`${site.openFaqs.includes(1) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      When Autodeposit is enabled, idle USDC in your smart account is automatically routed into whitelisted, over-collateralized lending reserves on Circle Arc via an onchain policy. There are zero lockup periods—you can send, swap, or withdraw your full balance at any moment.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => site.toggleFaq(2)} aria-expanded={site.openFaqs.includes(2)} aria-controls="faq-body-2" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>Is my money safe? Can Paaco Pay ever move my funds?</span>
                      <span id="faq-icon-2" className="text-xl text-[#F2383A] transition-transform duration-200">{site.openFaqs.includes(2) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-2" className={`${site.openFaqs.includes(2) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Your funds remain inside your own self-custodial smart account at all times. Our automation is strictly bounded by an onchain policy that only permits depositing into or withdrawing from audited yield reserves—it cannot send funds to any external address without your biometric passkey signature.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => site.toggleFaq(3)} aria-expanded={site.openFaqs.includes(3)} aria-controls="faq-body-3" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>Do I need a separate crypto token to pay for gas fees?</span>
                      <span id="faq-icon-3" className="text-xl text-[#F2383A] transition-transform duration-200">{site.openFaqs.includes(3) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-3" className={`${site.openFaqs.includes(3) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      No. Because we run natively on Circle Arc, network fees are priced in predictable sub-penny amounts and paid directly in USDC. You never need to hold or manage a separate volatile gas token.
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
                        INSTANT PASSKEY ONBOARDING
                      </div>
                      <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.04]">
                        Your money, unchained.
                      </h2>
                      <p className="text-white/85 text-base sm:text-lg mt-3 leading-relaxed">
                        Create your self-custodial smart account in seconds. Earn 4.20% APY automatically and send digital dollars globally.
                      </p>
                    </div>
      
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 shrink-0">
                      <a href={PAACO_APP_URL} className="inline-flex items-center justify-center gap-2.5 bg-white hover:bg-[#FFF4F4] text-[#F2383A] font-bold text-sm sm:text-base px-7 py-4 rounded-full shadow-lg transition-all active:scale-95"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
                        </svg>
                        Create Passkey Account
                      </a>
                      <a
                        href={PAACO_APP_URL} className="inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 text-white border border-white/30 font-semibold text-sm sm:text-base px-6 py-4 rounded-full transition-all"
                      >
                        Explore Live Demo
                      </a>
                    </div>
                  </div>
                </div>
      
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-[#231F20]/[0.08]">
      
                  <div className="lg:col-span-4 space-y-5">
                    <a href="/" aria-label="Home" className="inline-flex items-center p-1.5 rounded-full hover:bg-[#F2383A]/[0.06] transition-transform hover:scale-105">
                      <img src="/paaco.png" alt="Paaco" className="w-14 h-14 shrink-0 object-contain" />
                    </a>
      
                    <p className="text-sm text-[#231F20]/65 leading-relaxed max-w-sm">
                      The consumer money app built on Circle Arc. Save in USDC &amp; EURC, earn automated onchain yield, and send funds worldwide with a single biometric passkey.
                    </p>
      
                    <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-white border border-[#231F20]/[0.08] shadow-2xs">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F2383A] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#F2383A]"></span>
                      </span>
                      <span className="text-xs font-mono-tech font-semibold text-[#231F20]">Arc Network: Operational</span>
                    </div>
      
                    <div className="flex items-center gap-2.5 pt-1">
                      <a href="#features" aria-label="X (Twitter)" className="w-9 h-9 rounded-full bg-white hover:bg-[#F2383A] text-[#231F20]/70 hover:text-white border border-[#231F20]/[0.08] flex items-center justify-center transition-all">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                      </a>
                      <a href="#security" aria-label="GitHub" className="w-9 h-9 rounded-full bg-white hover:bg-[#F2383A] text-[#231F20]/70 hover:text-white border border-[#231F20]/[0.08] flex items-center justify-center transition-all">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
                      </a>
                      <a href="#faq" aria-label="Discord Community" className="w-9 h-9 rounded-full bg-white hover:bg-[#F2383A] text-[#231F20]/70 hover:text-white border border-[#231F20]/[0.08] flex items-center justify-center transition-all">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>
                      </a>
                    </div>
                  </div>
      
                  <div className="lg:col-span-2 space-y-3.5">
                    <h4 className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#231F20]">Product</h4>
                    <ul className="space-y-2.5 text-sm text-[#231F20]/65">
                      <li><a href="/yield" className="hover:text-[#F2383A] transition-colors flex items-center gap-1.5">Save USDC <span className="text-[10px] font-bold text-[#F2383A] bg-[#FFF4F4] px-1.5 py-0.5 rounded-full">4.20%</span></a></li>
                      <li><a href="#features" className="hover:text-[#F2383A] transition-colors">Global Transfers</a></li>
                      <li><a href="#features" className="hover:text-[#F2383A] transition-colors">USDC ↔ EURC Swap</a></li>
                      <li><a href="#features" className="hover:text-[#F2383A] transition-colors">Cross-Chain Bridge</a></li>
                    </ul>
                  </div>
      
                  <div className="lg:col-span-2 space-y-3.5">
                    <h4 className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#231F20]">Infrastructure</h4>
                    <ul className="space-y-2.5 text-sm text-[#231F20]/65">
                      <li><a href="#security" className="hover:text-[#F2383A] transition-colors">Passkey Smart Accounts</a></li>
                      <li><a href="#security" className="hover:text-[#F2383A] transition-colors">Circle Arc Settlement</a></li>
                      <li><a href="#security" className="hover:text-[#F2383A] transition-colors">Onchain Policy Engine</a></li>
                      <li><a href="#security" className="hover:text-[#F2383A] transition-colors">Arc Studio Build</a></li>
                    </ul>
                  </div>
      
                  <div className="lg:col-span-2 space-y-3.5">
                    <h4 className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#231F20]">Resources</h4>
                    <ul className="space-y-2.5 text-sm text-[#231F20]/65">
                      <li><a href="#faq" className="hover:text-[#F2383A] transition-colors">Help &amp; FAQ</a></li>
                      <li><a href="/yield" className="hover:text-[#F2383A] transition-colors">APY Calculator</a></li>
                      <li><a href="#security" className="hover:text-[#F2383A] transition-colors">Security Audits</a></li>
                      <li><a href={PAACO_APP_URL} className="hover:text-[#F2383A] transition-colors text-left">Testnet Faucet</a></li>
                    </ul>
                  </div>
      
                  <div className="lg:col-span-2 space-y-3.5">
                    <h4 className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#231F20]">Legal</h4>
                    <ul className="space-y-2.5 text-sm text-[#231F20]/65">
                      <li><button onClick={() => site.showToast('Terms of Service: Self-custodial software interface for Circle Arc.')} className="hover:text-[#F2383A] transition-colors text-left">Terms of Service</button></li>
                      <li><button onClick={() => site.showToast('Privacy Policy: Zero tracking of private keys or biometric data.')} className="hover:text-[#F2383A] transition-colors text-left">Privacy Policy</button></li>
                      <li><button onClick={() => site.showToast('Risk Disclosures: Variable DeFi yields; testnet balances carry no real value.')} className="hover:text-[#F2383A] transition-colors text-left">Risk Disclosures</button></li>
                      <li><button onClick={() => site.showToast('Cookie Preferences: Essential session storage only.')} className="hover:text-[#F2383A] transition-colors text-left">Cookie Settings</button></li>
                    </ul>
                  </div>
      
                </div>
      
                <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#231F20]/60">
                      © 2026 Paaco Pay. Self-custodial smart wallet interface built on Circle Arc.
                    </p>
                    <p className="text-[11px] text-[#231F20]/45 max-w-2xl leading-relaxed">
                      APY rates are variable and reflect current onchain liquidity conditions. Paaco Pay is a non-custodial software interface and does not hold user funds or provide investment advice. Testnet prototype balances carry no real-world monetary value.
                    </p>
                  </div>
      
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="inline-flex items-center gap-1.5 bg-white border border-[#231F20]/[0.08] rounded-full px-3 py-1.5 shadow-2xs">
                      <span className="text-xs text-[#231F20]/50 font-medium">Display:</span>
                      <select id="footer-currency-select" value={site.currencyCode} onChange={(event) => site.changeDisplayCurrency(event.currentTarget.value)} aria-label="Display currency" className="text-xs font-bold text-[#231F20] bg-transparent focus:outline-none cursor-pointer">
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="KES">KES (KSh)</option>
                      </select>
                    </div>
                    <span className="text-xs font-semibold text-[#231F20]/65 bg-white border border-[#231F20]/[0.08] px-3 py-1.5 rounded-full">
                      English
                    </span>
                  </div>
                </div>
      
              </div>
            </footer>
          </div>
  )
}
