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
                    Illustrative Model • Arc Testnet Prototype
                  </div>
                  <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#231F20] uppercase leading-[1.02]">
                    How Paaco Save connects to vaults.
                  </h2>
                  <p className="text-[#231F20]/65 text-base sm:text-lg mt-3">
                    Inside the app, live USDC vaults are queried directly from Circle Earn Kit on Arc Testnet (Chain 5042002). The weighting simulator below is illustrative only—open /app to inspect live testnet vault APYs and liquidity.
                  </p>
                </div>
      
                
                <div className="flex flex-wrap items-center gap-3">
                  <div className="bg-white p-1.5 rounded-full border border-[#231F20]/[0.08] shadow-2xs inline-flex items-center gap-1">
                    <button id="regime-balanced" onClick={() => state.setAllocationRegime('balanced')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${state.allocationRegime === 'balanced' ? 'bg-[#F2383A] text-white shadow-xs' : 'text-[#231F20]/65 hover:text-[#231F20]'}`}>
                      Balanced Example
                    </button>
                    <button id="regime-treasury" onClick={() => state.setAllocationRegime('treasury')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${state.allocationRegime === 'treasury' ? 'bg-[#F2383A] text-white shadow-xs' : 'text-[#231F20]/65 hover:text-[#231F20]'}`}>
                      Conservative Example
                    </button>
                  </div>
                </div>
              </div>
      
              
              <div className="bg-white rounded-[2.5rem] p-6 sm:p-8 border border-[#231F20]/[0.07] shadow-[0_20px_50px_-15px_rgba(35,31,32,0.06)] mb-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#231F20]/[0.06]">
                  <div className="flex flex-wrap items-center gap-6">
                    <div>
                      <div className="text-[11px] font-mono-tech uppercase text-[#231F20]/50">Environment</div>
                      <div className="text-2xl sm:text-3xl font-black text-[#231F20] tracking-tight">Arc Testnet</div>
                    </div>
                    <div className="h-8 w-px bg-[#231F20]/10 hidden sm:block"></div>
                    <div>
                      <div className="text-[11px] font-mono-tech uppercase text-[#231F20]/50">Illustrative APY</div>
                      <div id="blended-apy-display" className="text-2xl sm:text-3xl font-black text-[#F2383A] tracking-tight">{state.allocationApy}</div>
                    </div>
                    <div className="h-8 w-px bg-[#231F20]/10 hidden sm:block"></div>
                    <div>
                      <div className="text-[11px] font-mono-tech uppercase text-[#231F20]/50">Vault Integration</div>
                      <div className="text-2xl sm:text-3xl font-black text-[#231F20] tracking-tight">Circle Earn Kit</div>
                    </div>
                  </div>
      
                  <a
                    href="https://explorer.testnet.arc.io/address/0x3600000000000000000000000000000000000000"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FBF9F8] border border-[#231F20]/[0.07] text-xs font-mono-tech text-[#231F20]/70 hover:text-[#F2383A] transition-colors"
                  >
                    <span>ARC TESTNET USDC:</span>
                    <span className="font-bold text-[#231F20]">0x3600...0000 ↗</span>
                  </a>
                </div>
      
                
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs font-mono-tech text-[#231F20]/60 mb-2">
                    <span>ILLUSTRATIVE PORTFOLIO WEIGHTING</span>
                    <span id="regime-caption">{state.allocationCaption}</span>
                  </div>
                  <div className="w-full h-3.5 rounded-full bg-[#FBF9F8] p-0.5 flex gap-1 overflow-hidden border border-[#231F20]/[0.06]">
                    <div id="bar-seg-1" className="h-full rounded-full bg-[#2775CA] transition-all duration-500" style={{ width: `${state.allocationWeights[0]}%` }}></div>
                    <div id="bar-seg-2" className="h-full rounded-full bg-[#F2383A] transition-all duration-500" style={{ width: `${state.allocationWeights[1]}%` }}></div>
                    <div id="bar-seg-3" className="h-full rounded-full bg-[#1B56B5] transition-all duration-500" style={{ width: `${state.allocationWeights[2]}%` }}></div>
                  </div>
                  <div className="flex flex-wrap items-center gap-5 mt-3 text-xs font-medium text-[#231F20]/70">
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#2775CA]"></span> Morpho USDC Vaults (<strong id="legend-w-1">{state.allocationWeights[0]}%</strong>)</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#F2383A]"></span> Liquid USDC Reserve (<strong id="legend-w-2">{state.allocationWeights[1]}%</strong>)</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#1B56B5]"></span> EURC Swap / Bridge (<strong id="legend-w-3">{state.allocationWeights[2]}%</strong>)</span>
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
                            <span className="font-extrabold text-base text-[#231F20]">Morpho USDC Vaults</span>
                          </div>
                          <div className="text-xs font-mono-tech text-[#231F20]/50 mt-0.5">CIRCLE EARN KIT • ARC TESTNET</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-[#F2383A] leading-none">LIVE IN /APP</div>
                        <div className="text-[10px] font-mono-tech text-[#231F20]/45 mt-1">VARIABLE APY</div>
                      </div>
                    </div>
      
                    <p className="text-sm text-[#231F20]/65 leading-relaxed mb-6">
                      Vault lists, live APYs, share prices, and risk warnings are fetched directly from Circle Earn Kit on Arc Testnet before you sign.
                    </p>
                  </div>
      
                  <div className="mt-6 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech">
                    <span className="text-[#231F20]/50">TESTNET PROTOTYPE</span>
                    <a
                      href="https://explorer.testnet.arc.io"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#231F20] hover:text-[#F2383A] font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      Arc Explorer ↗
                    </a>
                  </div>
                </div>
      
                
                <div className="spotlight-card bg-white rounded-[2.5rem] p-7 sm:p-8 border border-[#231F20]/[0.08] flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-6">
                      <div className="flex items-center gap-3.5">
                        <svg className="w-12 h-12 shrink-0 drop-shadow-xs" viewBox="0 0 40 40"><use href="#treasury-logo" /></svg>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-base text-[#231F20]">Liquid USDC Balance</span>
                          </div>
                          <div className="text-xs font-mono-tech text-[#231F20]/50 mt-0.5">NATIVE GAS &amp; PAYMENTS</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-[#F2383A] leading-none">1:1 USDC</div>
                        <div className="text-[10px] font-mono-tech text-[#231F20]/45 mt-1">ARC GAS TOKEN</div>
                      </div>
                    </div>
      
                    <p className="text-sm text-[#231F20]/65 leading-relaxed mb-6">
                      Keeping a small liquid USDC reserve in your Circle smart account pays sub-second Arc network fees for transfers, withdrawals, swaps, and bridges.
                    </p>
                  </div>
      
                  <div className="mt-6 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech">
                    <span className="text-[#231F20]/50">TESTNET FAUCET</span>
                    <a
                      href="https://faucet.circle.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#231F20] hover:text-[#F2383A] font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      faucet.circle.com ↗
                    </a>
                  </div>
                </div>
      
                
                <div className="spotlight-card bg-white rounded-[2.5rem] p-7 sm:p-8 border border-[#231F20]/[0.08] flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-6">
                      <div className="flex items-center gap-3.5">
                        <svg className="w-12 h-12 shrink-0 drop-shadow-xs" viewBox="0 0 40 40"><use href="#eurc-logo" /></svg>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-base text-[#231F20]">USDC ↔ EURC &amp; CCTP</span>
                          </div>
                          <div className="text-xs font-mono-tech text-[#231F20]/50 mt-0.5">CIRCLE APP KIT • CCTP V2</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-[#F2383A] leading-none">0.5% MAX</div>
                        <div className="text-[10px] font-mono-tech text-[#231F20]/45 mt-1">SLIPPAGE GUARD</div>
                      </div>
                    </div>
      
                    <p className="text-sm text-[#231F20]/65 leading-relaxed mb-6">
                      Swap between Arc Testnet USDC and EURC with quote-bound minimum output limits, or bridge across Circle-supported EVM testnets over CCTP.
                    </p>
                  </div>
      
                  <div className="mt-6 pt-4 border-t border-[#231F20]/[0.06] flex items-center justify-between text-xs font-mono-tech">
                    <span className="text-[#231F20]/50">CCTP V2 TESTNET</span>
                    <a
                      href="https://explorer.testnet.arc.io/address/0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#231F20] hover:text-[#F2383A] font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      TokenMessengerV2 ↗
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
