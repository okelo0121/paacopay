import type { YieldPageState } from './yield-page-types'

type Props = { state: YieldPageState }

export default function ReserveLedgerSection({ state }: Props) {
  return (
    <>
      <section id="reserves" className="oval-sheet oval-sheet-sticky z-30 coral-mist-bg py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-[#F2383A]/25 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full reveal-up">
              
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A] mb-2">
                    <span className="w-2 h-2 rounded-full bg-[#F2383A] animate-pulse"></span>
                    Onchain Reserve Ledger • Circle Arc
                  </div>
                  <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#231F20] uppercase leading-[1.02]">
                    Where your yield comes from.
                  </h2>
                  <p className="text-[#231F20]/65 text-base sm:text-lg mt-3">
                    Zero synthetic tokens or opaque leverage. Every dollar is routed across audited, over-collateralized stablecoin markets and short-duration U.S. Treasury reserves.
                  </p>
                </div>
      
                
                <div className="flex flex-wrap items-center gap-3">
                  <div className="bg-white p-1.5 rounded-full border border-[#231F20]/[0.08] shadow-2xs inline-flex items-center gap-1">
                    <button id="regime-balanced" onClick={() => state.setAllocationRegime('balanced')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${state.allocationRegime === 'balanced' ? 'bg-[#F2383A] text-white shadow-xs' : 'text-[#231F20]/65 hover:text-[#231F20]'}`}>
                      Optimal Split
                    </button>
                    <button id="regime-treasury" onClick={() => state.setAllocationRegime('treasury')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${state.allocationRegime === 'treasury' ? 'bg-[#F2383A] text-white shadow-xs' : 'text-[#231F20]/65 hover:text-[#231F20]'}`}>
                      Max T-Bill Safety
                    </button>
                  </div>
                </div>
              </div>
      
              
              <div className="bg-white rounded-[2.5rem] p-6 sm:p-8 border border-[#231F20]/[0.07] shadow-[0_20px_50px_-15px_rgba(35,31,32,0.06)] mb-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#231F20]/[0.06]">
                  <div className="flex flex-wrap items-center gap-6">
                    <div>
                      <div className="text-[11px] font-mono-tech uppercase text-[#231F20]/50">Total Protocol Liquidity</div>
                      <div className="text-2xl sm:text-3xl font-black text-[#231F20] tracking-tight">$42,640,910</div>
                    </div>
                    <div className="h-8 w-px bg-[#231F20]/10 hidden sm:block"></div>
                    <div>
                      <div className="text-[11px] font-mono-tech uppercase text-[#231F20]/50">Blended Net APY</div>
                      <div id="blended-apy-display" className="text-2xl sm:text-3xl font-black text-[#F2383A] tracking-tight">{state.allocationApy}</div>
                    </div>
                    <div className="h-8 w-px bg-[#231F20]/10 hidden sm:block"></div>
                    <div>
                      <div className="text-[11px] font-mono-tech uppercase text-[#231F20]/50">Over-Collateralization</div>
                      <div className="text-2xl sm:text-3xl font-black text-[#231F20] tracking-tight">164.2%</div>
                    </div>
                  </div>
      
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FBF9F8] border border-[#231F20]/[0.07] text-xs font-mono-tech text-[#231F20]/70">
                    <span>POLICY HASH:</span>
                    <span className="font-bold text-[#231F20]">0x7a4f...91e2</span>
                  </div>
                </div>
      
                
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs font-mono-tech text-[#231F20]/60 mb-2">
                    <span>ACTIVE PORTFOLIO WEIGHTING</span>
                    <span id="regime-caption">{state.allocationCaption}</span>
                  </div>
                  <div className="w-full h-3.5 rounded-full bg-[#FBF9F8] p-0.5 flex gap-1 overflow-hidden border border-[#231F20]/[0.06]">
                    <div id="bar-seg-1" className="h-full rounded-full bg-[#2775CA] transition-all duration-500" style={{ width: `${state.allocationWeights[0]}%` }}></div>
                    <div id="bar-seg-2" className="h-full rounded-full bg-[#F2383A] transition-all duration-500" style={{ width: `${state.allocationWeights[1]}%` }}></div>
                    <div id="bar-seg-3" className="h-full rounded-full bg-[#1B56B5] transition-all duration-500" style={{ width: `${state.allocationWeights[2]}%` }}></div>
                  </div>
                  <div className="flex flex-wrap items-center gap-5 mt-3 text-xs font-medium text-[#231F20]/70">
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#2775CA]"></span> Arc Prime USDC (<strong id="legend-w-1">{state.allocationWeights[0]}%</strong>)</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#F2383A]"></span> U.S. Treasury Liquidity (<strong id="legend-w-2">{state.allocationWeights[1]}%</strong>)</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#1B56B5]"></span> Euro Coin FX Reserve (<strong id="legend-w-3">{state.allocationWeights[2]}%</strong>)</span>
                  </div>
                </div>
              </div>
      
              
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                <div className="spotlight-card bg-white rounded-[2.5rem] p-7 sm:p-8 border border-[#231F20]/[0.08] flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-6">
                      <div className="flex items-center gap-3.5">
                        <svg className="w-12 h-12 shrink-0 drop-shadow-xs" viewBox="0 0 40 40"><use href="#usdc-logo" /></svg>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-base text-[#231F20]">Arc Prime USDC</span>
                            <svg className="w-4 h-4 text-[#2775CA]" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                          </div>
                          <div className="text-xs font-mono-tech text-[#231F20]/50 mt-0.5">CIRCLE NATIVE • ARC-01</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-black text-[#F2383A] leading-none">4.38%</div>
                        <div className="text-[10px] font-mono-tech text-[#231F20]/45 mt-1">NET APY</div>
                      </div>
                    </div>
      
                    <p className="text-sm text-[#231F20]/65 leading-relaxed mb-6">
                      Over-collateralized institutional credit market backed by liquid blue-chip collateral and real-time onchain liquidation guardrails.
                    </p>
      
                    
                    <div className="grid grid-cols-2 gap-2.5 bg-[#FBF9F8] p-3.5 rounded-2xl border border-[#231F20]/[0.05] text-xs font-mono-tech">
                      <div>
                        <div className="text-[10px] text-[#231F20]/45">POOL LIQUIDITY</div>
                        <div className="font-bold text-[#231F20] mt-0.5">$23.02M</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#231F20]/45">UTILIZATION</div>
                        <div className="font-bold text-[#231F20] mt-0.5">81.4%</div>
                      </div>
                      <div className="pt-1.5 border-t border-[#231F20]/[0.05]">
                        <div className="text-[10px] text-[#231F20]/45">MIN COLLATERAL</div>
                        <div className="font-bold text-[#2775CA] mt-0.5">168.0%</div>
                      </div>
                      <div className="pt-1.5 border-t border-[#231F20]/[0.05]">
                        <div className="text-[10px] text-[#231F20]/45">ALLOCATION</div>
                        <div id="card-w-1" className="font-bold text-[#231F20] mt-0.5">{state.allocationWeights[0]}% WEIGHT</div>
                      </div>
                    </div>
                  </div>
      
                  <div className="mt-6 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech">
                    <span className="text-[#231F20]/50">AUDITED BY OTTERSEC</span>
                    <button onClick={() => state.showToast('Contract 0x3b81...4f90 verified on Circle Arc Explorer')} className="text-[#231F20] hover:text-[#F2383A] font-bold inline-flex items-center gap-1 transition-colors">
                      0x3b81...4f90 ↗
                    </button>
                  </div>
                </div>
      
                
                <div className="spotlight-card bg-white rounded-[2.5rem] p-7 sm:p-8 border border-[#231F20]/[0.08] flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-6">
                      <div className="flex items-center gap-3.5">
                        <svg className="w-12 h-12 shrink-0 drop-shadow-xs" viewBox="0 0 40 40"><use href="#treasury-logo" /></svg>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-base text-[#231F20]">T-Bill Liquidity Vault</span>
                            <svg className="w-4 h-4 text-[#F2383A]" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                          </div>
                          <div className="text-xs font-mono-tech text-[#231F20]/50 mt-0.5">SHORT-DURATION • UST-02</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-black text-[#F2383A] leading-none">3.94%</div>
                        <div className="text-[10px] font-mono-tech text-[#231F20]/45 mt-1">NET APY</div>
                      </div>
                    </div>
      
                    <p className="text-sm text-[#231F20]/65 leading-relaxed mb-6">
                      Backed 1:1 by short-dated U.S. Treasury bills and overnight reverse repo agreements with atomic USDC redemption buffers.
                    </p>
      
                    <div className="grid grid-cols-2 gap-2.5 bg-[#FBF9F8] p-3.5 rounded-2xl border border-[#231F20]/[0.05] text-xs font-mono-tech">
                      <div>
                        <div className="text-[10px] text-[#231F20]/45">POOL LIQUIDITY</div>
                        <div className="font-bold text-[#231F20] mt-0.5">$13.65M</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#231F20]/45">AVG MATURITY</div>
                        <div className="font-bold text-[#231F20] mt-0.5">14 DAYS</div>
                      </div>
                      <div className="pt-1.5 border-t border-[#231F20]/[0.05]">
                        <div className="text-[10px] text-[#231F20]/45">UNDERLYING</div>
                        <div className="font-bold text-[#F2383A] mt-0.5">U.S. T-BILLS</div>
                      </div>
                      <div className="pt-1.5 border-t border-[#231F20]/[0.05]">
                        <div className="text-[10px] text-[#231F20]/45">ALLOCATION</div>
                        <div id="card-w-2" className="font-bold text-[#231F20] mt-0.5">{state.allocationWeights[1]}% WEIGHT</div>
                      </div>
                    </div>
                  </div>
      
                  <div className="mt-6 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech">
                    <span className="text-[#231F20]/50">AUDITED BY SPEARBIT</span>
                    <button onClick={() => state.showToast('Contract 0x91c4...72a8 verified on Circle Arc Explorer')} className="text-[#231F20] hover:text-[#F2383A] font-bold inline-flex items-center gap-1 transition-colors">
                      0x91c4...72a8 ↗
                    </button>
                  </div>
                </div>
      
                
                <div className="spotlight-card bg-white rounded-[2.5rem] p-7 sm:p-8 border border-[#231F20]/[0.08] flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-6">
                      <div className="flex items-center gap-3.5">
                        <svg className="w-12 h-12 shrink-0 drop-shadow-xs" viewBox="0 0 40 40"><use href="#eurc-logo" /></svg>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-base text-[#231F20]">Euro Coin Reserve</span>
                            <svg className="w-4 h-4 text-[#1B56B5]" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                          </div>
                          <div className="text-xs font-mono-tech text-[#231F20]/50 mt-0.5">CIRCLE EURC • EUR-01</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-black text-[#F2383A] leading-none">3.85%</div>
                        <div className="text-[10px] font-mono-tech text-[#231F20]/45 mt-1">NET APY</div>
                      </div>
                    </div>
      
                    <p className="text-sm text-[#231F20]/65 leading-relaxed mb-6">
                      MiCA-aligned Euro liquidity pool powering instant EURC savings yield and low-slippage cross-currency FX settlement.
                    </p>
      
                    <div className="grid grid-cols-2 gap-2.5 bg-[#FBF9F8] p-3.5 rounded-2xl border border-[#231F20]/[0.05] text-xs font-mono-tech">
                      <div>
                        <div className="text-[10px] text-[#231F20]/45">POOL LIQUIDITY</div>
                        <div className="font-bold text-[#231F20] mt-0.5">€5.48M</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#231F20]/45">UTILIZATION</div>
                        <div className="font-bold text-[#231F20] mt-0.5">79.2%</div>
                      </div>
                      <div className="pt-1.5 border-t border-[#231F20]/[0.05]">
                        <div className="text-[10px] text-[#231F20]/45">RESERVE RATIO</div>
                        <div className="font-bold text-[#1B56B5] mt-0.5">100% CASH</div>
                      </div>
                      <div className="pt-1.5 border-t border-[#231F20]/[0.05]">
                        <div className="text-[10px] text-[#231F20]/45">ALLOCATION</div>
                        <div id="card-w-3" className="font-bold text-[#231F20] mt-0.5">{state.allocationWeights[2]}% WEIGHT</div>
                      </div>
                    </div>
                  </div>
      
                  <div className="mt-6 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech">
                    <span className="text-[#231F20]/50">AUDITED BY OTTERSEC</span>
                    <button onClick={() => state.showToast('Contract 0x6e19...8d04 verified on Circle Arc Explorer')} className="text-[#231F20] hover:text-[#F2383A] font-bold inline-flex items-center gap-1 transition-colors">
                      0x6e19...8d04 ↗
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
