import { PAACO_APP_URL } from '../app-links'

export default function MainHowItWorksSection() {
  return (
    <>
      <section id="how-it-works" className="oval-sheet oval-sheet-sticky z-30 coral-mist-bg py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-[#F2383A]/25 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full reveal-up">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
                <div className="max-w-2xl">
                  <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">3-Step Activation</span>
                  <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#231F20] mt-2 uppercase leading-[1.02]">
                    From phone number to earning in seconds.
                  </h2>
                </div>
                <a href={PAACO_APP_URL} className="self-start md:self-auto inline-flex items-center gap-2 text-sm font-bold text-white bg-[#F2383A] hover:bg-[#DC2626] px-7 py-3.5 rounded-full transition-all shadow-lg shadow-[#F2383A]/20">
                  Create Passkey Account
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                </a>
              </div>
      
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="spotlight-card bg-white rounded-[2.5rem] p-8 sm:p-10 border border-[#F2383A]/15 flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-center justify-between mb-8">
                      <span className="w-12 h-12 rounded-full bg-[#F2383A] text-white font-mono-tech font-bold text-base flex items-center justify-center shadow-md shadow-[#F2383A]/25">01</span>
                      <span className="text-xs font-mono-tech text-[#231F20]/45">WEBAUTHN P-256</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#231F20]">Verify with Face or Touch ID</h3>
                    <p className="text-sm sm:text-base text-[#231F20]/65 mt-3 leading-relaxed">
                      Enter your mobile number and create a hardware-secured smart account with a single biometric tap. No browser extensions or 12-word seed phrases.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech text-[#F2383A] font-semibold">
                    <span>Setup time</span>
                    <span>~8 seconds</span>
                  </div>
                </div>
      
                <div className="spotlight-card bg-white rounded-[2.5rem] p-8 sm:p-10 border border-[#F2383A]/15 flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-center justify-between mb-8">
                      <span className="w-12 h-12 rounded-full bg-[#FFF4F4] text-[#F2383A] border border-[#F2383A]/25 font-mono-tech font-bold text-base flex items-center justify-center">02</span>
                      <span className="text-xs font-mono-tech text-[#231F20]/45">POLICY ROUTER</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#231F20]">Flip Autodeposit ON</h3>
                    <p className="text-sm sm:text-base text-[#231F20]/65 mt-3 leading-relaxed">
                      Add USDC or EURC and toggle Autodeposit. Your smart account automatically allocates idle balances into audited, whitelisted yield reserves.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech text-[#F2383A] font-semibold">
                    <span>Custody model</span>
                    <span>100% Self-Custodial</span>
                  </div>
                </div>
      
                <div className="spotlight-card bg-white rounded-[2.5rem] p-8 sm:p-10 border border-[#F2383A]/15 flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-center justify-between mb-8">
                      <span className="w-12 h-12 rounded-full bg-[#FFF4F4] text-[#F2383A] border border-[#F2383A]/25 font-mono-tech font-bold text-base flex items-center justify-center">03</span>
                      <span className="text-xs font-mono-tech text-[#231F20]/45">INSTANT LIQUIDITY</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#231F20]">Earn 4.20% &amp; Spend Anytime</h3>
                    <p className="text-sm sm:text-base text-[#231F20]/65 mt-3 leading-relaxed">
                      Your balance compounds continuously without lockups. Send USDC globally, swap to EURC, or withdraw to any wallet in under a second.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech text-[#F2383A] font-semibold">
                    <span>Withdrawal lockup</span>
                    <span>None (Instant)</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
