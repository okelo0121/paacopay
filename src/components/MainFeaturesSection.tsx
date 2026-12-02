export default function MainFeaturesSection() {
  return (
    <>
      <section id="features" className="oval-sheet oval-sheet-sticky z-40 white-oval-bg py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-[#231F20]/15 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <div className="max-w-3xl mb-14 reveal-up">
                <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">Core Capabilities</span>
                <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#231F20] mt-2 uppercase leading-[1.02]">
                  Everything a modern money app should be.
                </h2>
                <p className="text-[#231F20]/65 text-lg mt-4">
                  Built on Arc Testnet with passkey smart accounts, native USDC gas fees, Morpho vaults, and Circle CCTP bridging—no browser extension needed.
                </p>
              </div>
      
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-7 spotlight-card bg-[#FBF9F8] rounded-[2.5rem] p-8 sm:p-10 border border-[#231F20]/[0.07] reveal-up flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-full bg-[#F2383A] text-white flex items-center justify-center shadow-md shadow-[#F2383A]/20">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
                        </svg>
                      </div>
                      <span className="text-xs font-mono-tech text-[#231F20]/45">HARDWARE ENCLAVE</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#231F20]">Passkey Smart Accounts</h3>
                    <p className="text-[#231F20]/65 mt-2.5 leading-relaxed">
                      Your device's biometric secure enclave signs every ERC-4337 UserOperation locally. A 12-word BIP-39 recovery phrase lets you authorize a new passkey if your device is lost, and you can revoke old passkeys onchain.
                    </p>
                  </div>
                  <div className="mt-8 pt-5 border-t border-[#231F20]/[0.06] flex items-center gap-6 text-xs font-mono-tech text-[#231F20]/60">
                    <span>CURVE: P-256</span>
                    <span>RECOVERY: 12-WORD BACKUP</span>
                  </div>
                </div>
      
                <div className="md:col-span-5 coral-chevron-bg text-white rounded-[2.5rem] p-8 sm:p-10 reveal-up flex flex-col justify-between shadow-xl shadow-[#F2383A]/20">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-full bg-white text-[#F2383A] flex items-center justify-center">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                        </svg>
                      </div>
                      <span className="text-xs font-mono-tech text-white/85">AUTO-COMPOUNDING</span>
                    </div>
                    <h3 className="text-2xl font-bold">4.20% Onchain Yield</h3>
                    <p className="text-white/85 mt-2.5 leading-relaxed">
                      Earn real-time yield on digital dollars without lockups or minimum balance penalties. Withdraw your principal and earnings anytime.
                    </p>
                  </div>
                  <div className="mt-8 pt-5 border-t border-white/20 flex items-center justify-between text-xs font-mono-tech text-white">
                    <span>LIQUIDITY: 24/7</span>
                    <span>LOCKUP: 0 DAYS</span>
                  </div>
                </div>
      
                <div className="md:col-span-5 spotlight-card bg-[#FFF4F4] rounded-[2.5rem] p-8 sm:p-10 border border-[#F2383A]/15 reveal-up flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-full bg-white text-[#F2383A] flex items-center justify-center shadow-xs">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                        </svg>
                      </div>
                      <span className="text-xs font-mono-tech text-[#F2383A]/80">FX ENGINE</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#231F20]">Instant USDC ↔ EURC Swaps</h3>
                    <p className="text-[#231F20]/65 mt-2.5 leading-relaxed">
                      Hold and convert between US Dollars and Euros at institutional FX rates with zero hidden spreads.
                    </p>
                  </div>
                  <div className="mt-8 pt-5 border-t border-[#F2383A]/10 flex items-center justify-between text-xs font-mono-tech text-[#231F20]/65">
                    <span>SPREAD: INSTITUTIONAL</span>
                    <span>SETTLEMENT: &lt; 400MS</span>
                  </div>
                </div>
      
                <div className="md:col-span-7 spotlight-card bg-[#FBF9F8] rounded-[2.5rem] p-8 sm:p-10 border border-[#231F20]/[0.07] reveal-up flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-full bg-white text-[#F2383A] border border-[#231F20]/[0.07] flex items-center justify-center">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <span className="text-xs font-mono-tech text-[#231F20]/45">CIRCLE ARC RAILS</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#231F20]">Sub-Second Global Transfers &amp; Cross-Chain Bridge</h3>
                    <p className="text-[#231F20]/65 mt-2.5 leading-relaxed">
                      Send money across borders in under a second with predictable, sub-penny gas fees paid directly in USDC—plus native bridging across supported networks.
                    </p>
                  </div>
                  <div className="mt-8 pt-5 border-t border-[#231F20]/[0.06] flex items-center gap-6 text-xs font-mono-tech text-[#231F20]/60">
                    <span>GAS TOKEN: NATIVE USDC</span>
                    <span>FINALITY: DETERMINISTIC</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
