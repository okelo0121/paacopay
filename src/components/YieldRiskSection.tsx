export default function YieldRiskSection() {
  return (
    <>
      <section id="risks" className="oval-sheet oval-sheet-sticky z-[48] coral-chevron-bg text-white py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-white/30 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full reveal-up">
              <div className="max-w-3xl mb-14">
                <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-white/85">Radical Risk Transparency</span>
                <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white mt-2 uppercase leading-[1.02]">
                  Clear guardrails. Honest disclosures.
                </h2>
                <p className="text-white/85 text-lg mt-4 leading-relaxed">
                  Real yield comes with real mechanics. Here is exactly how your funds are protected—and what risks exist in onchain lending.
                </p>
              </div>
      
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-6 bg-white text-[#231F20] rounded-[2.75rem] p-8 sm:p-10 shadow-2xl shadow-red-950/20 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-mono-tech font-bold uppercase tracking-wider text-[#F2383A]">Policy-Enforced Protection</span>
                    <h3 className="text-2xl sm:text-3xl font-bold text-[#231F20] mt-3 leading-snug">
                      Your smart account cannot send funds to unapproved contracts.
                    </h3>
                    <p className="text-[#231F20]/70 mt-4 leading-relaxed">
                      Even if our offchain rate-monitoring service went offline or experienced a bug, the onchain policy inside your wallet strictly restricts automated calls to <code className="text-xs font-mono-tech bg-[#FFF4F4] text-[#F2383A] px-2 py-1 rounded-full font-semibold">deposit()</code> and <code className="text-xs font-mono-tech bg-[#FFF4F4] text-[#F2383A] px-2 py-1 rounded-full font-semibold">withdraw()</code> on audited Circle Arc pools.
                    </p>
                  </div>
      
                  <div className="mt-8 pt-6 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech">
                    <span className="text-[#231F20]/55">CUSTODY STATUS</span>
                    <span className="text-[#F2383A] font-bold">100% NON-CUSTODIAL</span>
                  </div>
                </div>
      
                <div className="lg:col-span-6 grid grid-cols-1 gap-4">
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">1. Variable Market Rates</h3>
                      <span className="text-xs font-mono-tech text-white/80">MARKET RISK</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      4.20% APY reflects current borrower demand and Treasury yields. Rates fluctuate dynamically onchain and are never fixed guarantees.
                    </p>
                  </div>
      
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">2. Smart Contract &amp; Liquidity Risk</h3>
                      <span className="text-xs font-mono-tech text-white/80">PROTOCOL RISK</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      Supplying USDC or EURC to audited lending reserves carries residual smart-contract risk or temporary high-utilization delays during extreme market volatility.
                    </p>
                  </div>
      
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">3. Stablecoin Peg Integrity</h3>
                      <span className="text-xs font-mono-tech text-white/80">ISSUER RISK</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      Paaco Save supports only regulated, 1:1 cash-and-Treasury backed stablecoins (USDC &amp; EURC) issued natively on Circle Arc.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
