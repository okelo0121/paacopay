export default function YieldRoutingSection() {
  return (
    <>
      <section id="routing" className="oval-sheet oval-sheet-sticky z-20 coral-chevron-bg text-white py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-white/30 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full reveal-up">
              <div className="max-w-3xl mb-14">
                <div className="inline-flex items-center gap-2 text-xs font-mono-tech font-bold uppercase tracking-widest text-white/85 mb-3">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                  Automated Yield Routing
                </div>
                <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white uppercase leading-[1.02]">
                  Always on the optimal rate. Zero manual effort.
                </h2>
                <p className="text-white/85 text-lg mt-4 max-w-2xl">
                  Lending rates shift across markets every hour. Paaco Save continuously monitors over-collateralized Circle Arc liquidity pools and routes your allocation automatically.
                </p>
              </div>
      
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white/12 backdrop-blur-md rounded-[2.5rem] p-8 sm:p-10 border border-white/20 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-mono-tech uppercase tracking-wider text-white/80">Step 01 • Sweeps</span>
                      <span className="w-2.5 h-2.5 rounded-full bg-white"></span>
                    </div>
                    <h3 className="text-2xl font-bold text-white">Idle Balance Detection</h3>
                    <p className="text-sm sm:text-base text-white/85 mt-3 leading-relaxed">
                      The moment USDC or EURC lands in your wallet—via transfer, swap, or bridge—your smart account sweeps idle funds into yield generation without extra gas prompts.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-mono-tech text-white">
                    <span>GAS COST</span>
                    <span>SPONSORED / SUB-PENNY</span>
                  </div>
                </div>
      
                <div className="bg-white text-[#231F20] rounded-[2.5rem] p-8 sm:p-10 shadow-2xl shadow-red-950/20 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-mono-tech uppercase tracking-wider text-[#F2383A] font-bold">Step 02 • Rebalancing</span>
                      <span className="text-xs font-mono-tech font-bold text-[#231F20]/50">24/7 MONITOR</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#231F20]">Autonomous Rate Optimization</h3>
                    <p className="text-sm sm:text-base text-[#231F20]/70 mt-3 leading-relaxed">
                      Our policy-bounded router compares real-time utilization and borrow demand across whitelisted Circle Arc markets, shifting allocations whenever a higher risk-adjusted APY emerges.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-[#231F20]/[0.08] flex items-center justify-between text-xs font-mono-tech text-[#F2383A] font-bold">
                    <span>REBALANCE LATENCY</span>
                    <span>&lt; 400ms ON ARC</span>
                  </div>
                </div>
      
                <div className="bg-white/12 backdrop-blur-md rounded-[2.5rem] p-8 sm:p-10 border border-white/20 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-mono-tech uppercase tracking-wider text-white/80">Step 03 • Spending</span>
                      <span className="text-xs font-mono-tech text-white/80">JUST-IN-TIME</span>
                    </div>
                    <h3 className="text-2xl font-bold text-white">Spend Directly From Yield</h3>
                    <p className="text-sm sm:text-base text-white/85 mt-3 leading-relaxed">
                      Need to pay a friend or swap currencies? Your smart account atomically unpacks the exact amount needed from your yield reserve in the same transaction.
                    </p>
                  </div>
                  <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-mono-tech text-white">
                    <span>UNBONDING DELAY</span>
                    <span>0 SECONDS</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
