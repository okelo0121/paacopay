export default function MainTelemetrySection() {
  return (
    <>
      <section className="oval-sheet oval-sheet-sticky z-20 coral-chevron-bg text-white py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-white/30 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full reveal-up">
              <div className="max-w-3xl mb-14">
                <div className="inline-flex items-center gap-2 text-xs font-mono-tech font-bold uppercase tracking-widest text-white/85 mb-3">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                  Arc Testnet Architecture (Chain 5042002)
                </div>
                <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white uppercase leading-[1.02]">
                  Built for speed. Verified onchain.
                </h2>
                <p className="text-white/85 text-lg mt-4 max-w-xl">
                  Paaco Pay is a non-custodial Arc Testnet prototype powered by Circle Modular Wallets, Earn Kit, and App Kit. Balances on testnet have no real monetary value.
                </p>
              </div>
      
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white/12 backdrop-blur-md rounded-[2.5rem] p-8 sm:p-10 border border-white/20 flex flex-col justify-between hover:bg-white/18 transition-colors">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-mono-tech uppercase tracking-wider text-white/80">Smart Account Standard</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-white"></span>
                  </div>
                  <div>
                    <div className="text-5xl sm:text-6xl font-black tracking-tight text-white">
                      ERC-4337
                    </div>
                    <p className="text-sm text-white/80 mt-3">Circle Modular Wallets (ERC-6900) with EIP-5792 atomic approve + execute batching.</p>
                  </div>
                </div>
      
                <div className="bg-white text-[#231F20] rounded-[2.5rem] p-8 sm:p-10 shadow-2xl shadow-red-950/20 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-mono-tech uppercase tracking-wider text-[#231F20]/55">Settlement Finality</span>
                    <span className="text-xs font-mono-tech font-bold text-[#F2383A]">DETERMINISTIC</span>
                  </div>
                  <div>
                    <div className="text-5xl sm:text-6xl font-black tracking-tight text-[#F2383A]">
                      &lt;1s
                    </div>
                    <p className="text-sm text-[#231F20]/65 mt-3">Sub-second deterministic finality on Arc Testnet with predictable gas paid natively in USDC.</p>
                  </div>
                </div>
      
                <div className="bg-white/12 backdrop-blur-md rounded-[2.5rem] p-8 sm:p-10 border border-white/20 flex flex-col justify-between hover:bg-white/18 transition-colors">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-mono-tech uppercase tracking-wider text-white/80">Account Recovery</span>
                    <span className="text-xs font-mono-tech text-white/80">SELF-CUSTODIAL</span>
                  </div>
                  <div>
                    <div className="text-5xl sm:text-6xl font-black tracking-tight text-white">
                      Passkey + 12w
                    </div>
                    <p className="text-sm text-white/80 mt-3">WebAuthn P-256 biometrics for daily signing, 12-word backup for device loss, and onchain owner revocation.</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
