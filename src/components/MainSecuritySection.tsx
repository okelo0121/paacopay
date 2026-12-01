export default function MainSecuritySection() {
  return (
    <>
      <section id="security" className="oval-sheet oval-sheet-sticky z-[48] coral-chevron-bg text-white py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-white/30 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <div className="max-w-3xl mb-14 reveal-up">
                <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-white/85">Architecture &amp; Custody</span>
                <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white mt-2 uppercase leading-[1.02]">
                  Onchain automation without giving up ownership.
                </h2>
                <p className="text-white/85 text-lg mt-4 leading-relaxed">
                  Your smart account enforces strict onchain policy guardrails. Automation can only move funds between your wallet and whitelisted Circle Arc yield reserves.
                </p>
              </div>
      
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 bg-white text-[#231F20] rounded-[2.75rem] p-8 sm:p-10 shadow-2xl shadow-red-950/20 flex flex-col justify-between reveal-up">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-mono-tech font-semibold uppercase tracking-wider text-[#F2383A]">Bounded Onchain Policy</span>
                      <span className="text-xs font-mono-tech text-[#231F20]/45">VERIFIABLE ON ARC</span>
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-bold text-[#231F20] leading-snug">
                      "The worst our automation can ever do is pick a lower yield rate."
                    </h3>
                    <p className="text-[#231F20]/65 mt-4 leading-relaxed">
                      Every Paaco Pay wallet is a programmable smart account governed by an explicit onchain policy. That policy lists only two permitted instructions—<code className="text-xs font-mono-tech bg-[#FFF4F4] text-[#F2383A] px-2 py-1 rounded-full font-semibold">deposit()</code> and <code className="text-xs font-mono-tech bg-[#FFF4F4] text-[#F2383A] px-2 py-1 rounded-full font-semibold">withdraw()</code>—on audited, whitelisted stablecoin reserves.
                    </p>
                  </div>
      
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-8 pt-6 border-t border-[#231F20]/[0.06]">
                    <div className="bg-[#FBF9F8] rounded-3xl p-4">
                      <div className="text-xs font-mono-tech text-[#F2383A] font-bold">ALLOWED</div>
                      <div className="text-sm font-semibold text-[#231F20] mt-1">Rebalance between whitelisted USDC vaults</div>
                    </div>
                    <div className="bg-[#FFF4F4] rounded-3xl p-4">
                      <div className="text-xs font-mono-tech text-[#F2383A] font-bold">IMPOSSIBLE</div>
                      <div className="text-sm font-semibold text-[#231F20] mt-1">External transfers without your biometric passkey</div>
                    </div>
                  </div>
                </div>
      
                <div className="lg:col-span-5 grid grid-cols-1 gap-4 reveal-up">
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">Self-Custodial by Design</h3>
                      <span className="text-xs font-mono-tech text-white/80">01</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      Your keys never leave your device's hardware enclave. We cannot freeze, lend, or move your balances without your passkey signature.
                    </p>
                  </div>
      
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">Built on Circle Arc</h3>
                      <span className="text-xs font-mono-tech text-white/80">02</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      Purpose-built stablecoin settlement layer with institutional reliability, deterministic finality, and native USDC gas fees.
                    </p>
                  </div>
      
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">1:1 Reserved Digital Cash</h3>
                      <span className="text-xs font-mono-tech text-white/80">03</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      Transact in regulated, fully-backed USDC and EURC redeemable 1:1 for fiat currency worldwide.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
