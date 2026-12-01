export default function MainTelemetrySection() {
  return (
    <>
      <section className="oval-sheet oval-sheet-sticky z-20 coral-chevron-bg text-white py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-white/30 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full reveal-up">
              <div className="max-w-3xl mb-14">
                <div className="inline-flex items-center gap-2 text-xs font-mono-tech font-bold uppercase tracking-widest text-white/85 mb-3">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                  Live Network Telemetry
                </div>
                <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white uppercase leading-[1.02]">
                  Built for speed. Verified onchain.
                </h2>
                <p className="text-white/85 text-lg mt-4 max-w-xl">
                  Every transfer, FX conversion, and automated yield allocation settles deterministically on Circle Arc.
                </p>
              </div>
      
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white/12 backdrop-blur-md rounded-[2.5rem] p-8 sm:p-10 border border-white/20 flex flex-col justify-between hover:bg-white/18 transition-colors">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-mono-tech uppercase tracking-wider text-white/80">Total USDC Saved</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-white"></span>
                  </div>
                  <div>
                    <div className="text-5xl sm:text-6xl font-black tracking-tight text-white">
                      $<span className="count-up" data-target="14.8" data-decimals="1">14.8</span>M+
                    </div>
                    <p className="text-sm text-white/80 mt-3">Earning continuous 4.20% APY inside user-owned smart accounts.</p>
                  </div>
                </div>
      
                <div className="bg-white text-[#231F20] rounded-[2.5rem] p-8 sm:p-10 shadow-2xl shadow-red-950/20 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-mono-tech uppercase tracking-wider text-[#231F20]/55">Settlement Finality</span>
                    <span className="text-xs font-mono-tech font-bold text-[#F2383A]">DETERMINISTIC</span>
                  </div>
                  <div>
                    <div className="text-5xl sm:text-6xl font-black tracking-tight text-[#F2383A]">
                      <span className="count-up" data-target="380" data-decimals="0">380</span>ms
                    </div>
                    <p className="text-sm text-[#231F20]/65 mt-3">Sub-second finality with predictable sub-penny gas paid natively in USDC.</p>
                  </div>
                </div>
      
                <div className="bg-white/12 backdrop-blur-md rounded-[2.5rem] p-8 sm:p-10 border border-white/20 flex flex-col justify-between hover:bg-white/18 transition-colors">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-mono-tech uppercase tracking-wider text-white/80">Active Passkey Wallets</span>
                    <span className="text-xs font-mono-tech text-white/80">0 SEED PHRASES</span>
                  </div>
                  <div>
                    <div className="text-5xl sm:text-6xl font-black tracking-tight text-white">
                      <span className="count-up" data-target="48.5" data-decimals="1">48.5</span>K+
                    </div>
                    <p className="text-sm text-white/80 mt-3">Secured by hardware WebAuthn biometrics across iOS, Android, and desktop.</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
