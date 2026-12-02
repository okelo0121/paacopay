export default function YieldRoutingSection() {
  return (
    <>
      <section id="routing" className="oval-sheet oval-sheet-sticky z-20 coral-chevron-bg text-white py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-white/30 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full reveal-up">
              <div className="max-w-3xl mb-14">
                <div className="inline-flex items-center gap-2 text-xs font-mono-tech font-bold uppercase tracking-widest text-white/85 mb-3">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                  Batched Vault Execution
                </div>
                <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white uppercase leading-[1.02]">
                  Compare vaults. Deposit in one tap.
                </h2>
                <p className="text-white/85 text-lg mt-4 max-w-2xl">
                  Paaco Save surfaces live Morpho-powered USDC vaults on Arc Testnet through Circle Earn Kit and executes approve + deposit atomically in a single passkey UserOperation.
                </p>
              </div>
      
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white/12 backdrop-blur-md rounded-[2.5rem] p-8 sm:p-10 border border-white/20 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-mono-tech uppercase tracking-wider text-white/80">Step 01 • Quote</span>
                      <span className="w-2.5 h-2.5 rounded-full bg-white"></span>
                    </div>
                    <h3 className="text-2xl font-bold text-white">Live Vault Discovery</h3>
                    <p className="text-sm sm:text-base text-white/85 mt-3 leading-relaxed">
                      Browse active Arc Testnet USDC vaults ranked by APY, inspect expected shares, fees, and risk warnings before committing funds.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-mono-tech text-white">
                    <span>GAS TOKEN</span>
                    <span>NATIVE USDC ON ARC</span>
                  </div>
                </div>
      
                <div className="bg-white text-[#231F20] rounded-[2.5rem] p-8 sm:p-10 shadow-2xl shadow-red-950/20 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-mono-tech uppercase tracking-wider text-[#F2383A] font-bold">Step 02 • Batch</span>
                      <span className="text-xs font-mono-tech font-bold text-[#231F20]/50">EIP-5792</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#231F20]">Single-Prompt Atomic Deposit</h3>
                    <p className="text-sm sm:text-base text-[#231F20]/70 mt-3 leading-relaxed">
                      Our EIP-5792 smart-account shim bundles ERC-20 approval and vault deposit into one ERC-4337 UserOperation with strict target and zero-native-value checks.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-[#231F20]/[0.08] flex items-center justify-between text-xs font-mono-tech text-[#F2383A] font-bold">
                    <span>FINALITY ON ARC</span>
                    <span>SUB-SECOND DETERMINISTIC</span>
                  </div>
                </div>
      
                <div className="bg-white/12 backdrop-blur-md rounded-[2.5rem] p-8 sm:p-10 border border-white/20 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-mono-tech uppercase tracking-wider text-white/80">Step 03 • Withdraw</span>
                      <span className="text-xs font-mono-tech text-white/80">SELF-CUSTODIAL</span>
                    </div>
                    <h3 className="text-2xl font-bold text-white">Withdraw Back to Wallet</h3>
                    <p className="text-sm sm:text-base text-white/85 mt-3 leading-relaxed">
                      Redeem vault positions back to your passkey smart account at any time, subject to vault liquidity and a small USDC network fee.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-mono-tech text-white">
                    <span>CUSTODY</span>
                    <span>100% USER-OWNED</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
