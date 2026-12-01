import type { YieldPageState } from './yield-page-types'

type Props = { state: YieldPageState }

export default function CompoundingSimulatorSection({ state }: Props) {
  return (
    <>
      <section id="simulator" className="oval-sheet oval-sheet-sticky z-40 white-oval-bg py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-[#231F20]/15 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full reveal-up">
              <div className="bg-[#FBF9F8] rounded-[3rem] p-8 sm:p-12 lg:p-14 border border-[#231F20]/[0.07] shadow-[0_32px_70px_-15px_rgba(35,31,32,0.06)]">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
      
                  
                  <div className="lg:col-span-6 space-y-6">
                    <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">Compounding Wealth Simulator</span>
                    <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#231F20] uppercase leading-[1.04]">
                      Watch consistent saving compound.
                    </h2>
                    <p className="text-[#231F20]/65 text-base leading-relaxed">
                      Combine an initial deposit with recurring monthly top-ups. See how continuous <strong className="text-[#F2383A]">4.20% APY</strong> compounding outpaces a traditional <strong className="text-[#231F20]">0.45% APY</strong> bank account.
                    </p>
      
                    
                    <div className="bg-white rounded-3xl p-5 space-y-3 border border-[#231F20]/[0.06]">
                      <div className="flex items-center justify-between">
                        <label htmlFor="sim-initial-slider" className="text-sm font-semibold text-[#231F20]/75">Initial Deposit</label>
                        <span id="sim-initial-display" className="text-xl font-black text-[#231F20]">{state.simInitialLabel}</span>
                      </div>
                      <input id="sim-initial-slider" type="range" min="0" max="50000" step="500" value={state.simInitial} onChange={(event) => state.setSimInitial(Number(event.currentTarget.value))} className="w-full" />
                    </div>
      
                    
                    <div className="bg-white rounded-3xl p-5 space-y-3 border border-[#231F20]/[0.06]">
                      <div className="flex items-center justify-between">
                        <label htmlFor="sim-monthly-slider" className="text-sm font-semibold text-[#231F20]/75">Monthly Auto-Topup</label>
                        <span id="sim-monthly-display" className="text-xl font-black text-[#F2383A]">{state.simMonthlyLabel}</span>
                      </div>
                      <input id="sim-monthly-slider" type="range" min="0" max="2500" step="50" value={state.simMonthly} onChange={(event) => state.setSimMonthly(Number(event.currentTarget.value))} className="w-full" />
                    </div>
      
                    
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-sm font-semibold text-[#231F20]/70 mr-1">Horizon:</span>
                      <button onClick={() => state.setSimYears(1)} id="sim-yr-1" className={`sim-yr-btn px-5 py-2.5 rounded-full text-sm font-bold transition-all ${state.simYears === 1 ? 'bg-[#F2383A] text-white shadow-sm' : 'bg-white text-[#231F20]/70 border border-[#231F20]/[0.08]'}`}>1 Yr</button>
                      <button onClick={() => state.setSimYears(3)} id="sim-yr-3" className={`sim-yr-btn px-5 py-2.5 rounded-full text-sm font-bold transition-all ${state.simYears === 3 ? 'bg-[#F2383A] text-white shadow-sm' : 'bg-white text-[#231F20]/70 border border-[#231F20]/[0.08]'}`}>3 Yrs</button>
                      <button onClick={() => state.setSimYears(5)} id="sim-yr-5" className={`sim-yr-btn px-5 py-2.5 rounded-full text-sm font-bold transition-all ${state.simYears === 5 ? 'bg-[#F2383A] text-white shadow-sm' : 'bg-white text-[#231F20]/70 border border-[#231F20]/[0.08]'}`}>5 Yrs</button>
                      <button onClick={() => state.setSimYears(10)} id="sim-yr-10" className={`sim-yr-btn px-5 py-2.5 rounded-full text-sm font-bold transition-all ${state.simYears === 10 ? 'bg-[#F2383A] text-white shadow-sm' : 'bg-white text-[#231F20]/70 border border-[#231F20]/[0.08]'}`}>10 Yrs</button>
                    </div>
                  </div>
      
                  
                  <div className="lg:col-span-6 space-y-4">
                    <div className="coral-chevron-bg rounded-[2.5rem] p-8 text-white shadow-xl shadow-[#F2383A]/20">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono-tech uppercase tracking-widest text-white/85">PAACO SAVE PROJECTED BALANCE</span>
                        <span className="text-xs font-mono-tech font-bold bg-white/20 px-3 py-1 rounded-full">4.20% APY</span>
                      </div>
      
                      <div id="sim-paaco-total" className="text-4xl sm:text-5xl font-black tracking-tight mt-3">{state.simPaacoTotal}</div>
      
                      <div className="grid grid-cols-2 gap-4 mt-6 pt-5 border-t border-white/20">
                        <div>
                          <div className="text-xs text-white/75">Total Principal Contributed</div>
                          <div id="sim-principal-total" className="text-lg font-extrabold mt-0.5">{state.simPrincipal}</div>
                        </div>
                        <div>
                          <div className="text-xs text-white/75">Pure Yield Earned</div>
                          <div id="sim-paaco-yield" className="text-lg font-extrabold text-white mt-0.5">{state.simPaacoYield}</div>
                        </div>
                      </div>
                    </div>
      
                    
                    <div className="bg-white rounded-[2.5rem] p-7 border border-[#231F20]/[0.07]">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-sm text-[#231F20]/75">Traditional Bank (0.45% APY)</span>
                        <span id="sim-bank-total" className="font-extrabold text-base text-[#231F20]/75">{state.simBankTotal}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#231F20]/55">
                        <span>Bank interest earned: <strong id="sim-bank-yield">{state.simBankYield}</strong></span>
                        <span id="sim-advantage-pill" className="font-bold text-[#F2383A]">{state.simAdvantage}</span>
                      </div>
                    </div>
                  </div>
      
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
