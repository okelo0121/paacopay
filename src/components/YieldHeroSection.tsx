import type { YieldPageState } from './yield-page-types'
import { PAACO_APP_URL } from '../app-links'

type Props = { state: YieldPageState }

export default function YieldHeroSection({ state }: Props) {
  return (
    <>
      <section className="oval-sheet oval-sheet-sticky z-10 alabaster-lattice-bg !rounded-none !shadow-none pt-10 pb-20 lg:pt-14 lg:pb-24 overflow-hidden">
            <canvas id="hero-network-canvas" className="absolute inset-0 w-full h-full pointer-events-none opacity-80"></canvas>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
      
                
                <div className="lg:col-span-6 space-y-7 text-center lg:text-left reveal-up">
                  <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white border border-[#F2383A]/20 text-[12px] font-mono-tech font-semibold text-[#231F20] shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-[#F2383A] animate-pulse"></span>
                    PAACO SAVE • LIVE ONCHAIN YIELD
                  </div>
      
                  <h1 className="text-5xl sm:text-6xl xl:text-[66px] font-black tracking-tight text-[#231F20] leading-[0.98] uppercase">
                    Make your idle cash <span className="text-[#F2383A]">work</span> every second.
                  </h1>
      
                  <p className="text-lg sm:text-xl text-[#231F20]/70 max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal">
                    Earn up to <strong className="text-[#231F20]">4.20% APY</strong> on USDC and <strong className="text-[#231F20]">3.85% APY</strong> on EURC automatically. No lockups, no staking hoops, and 100% self-custodial inside your passkey smart account.
                  </p>
      
                  
                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
                    <div className="bg-white border border-[#231F20]/[0.08] rounded-full px-4 py-2 flex items-center gap-2 shadow-2xs">
                      <span className="w-2 h-2 rounded-full bg-[#F2383A]"></span>
                      <span className="text-xs font-mono-tech font-bold text-[#231F20]">USDC 4.20% APY</span>
                    </div>
                    <div className="bg-white border border-[#231F20]/[0.08] rounded-full px-4 py-2 flex items-center gap-2 shadow-2xs">
                      <span className="w-2 h-2 rounded-full bg-[#231F20]"></span>
                      <span className="text-xs font-mono-tech font-bold text-[#231F20]">EURC 3.85% APY</span>
                    </div>
                    <div className="bg-white border border-[#231F20]/[0.08] rounded-full px-4 py-2 flex items-center gap-2 shadow-2xs">
                      <span className="text-xs font-mono-tech font-bold text-[#F2383A]">0-SECOND LOCKUP</span>
                    </div>
                  </div>
      
                  
                  <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
                    <a href={PAACO_APP_URL} className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-[#F2383A] hover:bg-[#DC2626] text-white font-semibold text-base py-4 px-8 rounded-full shadow-xl shadow-[#F2383A]/25 transition-all active:scale-[0.99]"
                    >
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
                      </svg>
                      Activate Autodeposit
                    </a>
                    <a
                      href="#simulator" className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-[#FFF4F4] text-[#231F20] border border-[#231F20]/10 font-semibold text-base py-4 px-7 rounded-full transition-all"
                    >
                      Calculate Returns
                    </a>
                  </div>
                </div>
      
                
                <div className="lg:col-span-6 reveal-up" style={{ transitionDelay: '120ms' }}>
                  <div className="bg-white/95 backdrop-blur-md rounded-[2.75rem] p-5 sm:p-6 shadow-[0_32px_70px_-15px_rgba(242,56,58,0.14)] border border-[#F2383A]/15">
      
                    
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#231F20]/[0.06]">
                      <div className="flex items-center gap-2 bg-[#FBF9F8] p-1 rounded-full border border-[#231F20]/[0.06]">
                        <button id="vault-btn-usdc" onClick={() => state.selectHeroAsset('USDC')} className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${state.heroAsset === 'USDC' ? 'bg-[#F2383A] text-white shadow-xs' : 'text-[#231F20]/65 hover:text-[#231F20]'}`}>
                          USDC • 4.20%
                        </button>
                        <button id="vault-btn-eurc" onClick={() => state.selectHeroAsset('EURC')} className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${state.heroAsset === 'EURC' ? 'bg-[#F2383A] text-white shadow-xs' : 'text-[#231F20]/65 hover:text-[#231F20]'}`}>
                          EURC • 3.85%
                        </button>
                      </div>
      
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#231F20]/70">Autodeposit</span>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input id="hero-autodeposit-toggle" type="checkbox" checked={state.heroAutodeposit} onChange={(event) => state.toggleHeroAutodeposit(event.currentTarget.checked)} className="sr-only toggle-checkbox" />
                          <div className="toggle-label w-11 h-6 bg-[#231F20]/15 rounded-full transition-colors duration-200 flex items-center px-0.5">
                            <div className="toggle-dot w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200"></div>
                          </div>
                        </label>
                      </div>
                    </div>
      
                    
                    <div className="coral-chevron-bg rounded-[2.25rem] p-6 sm:p-7 text-white mt-5 shadow-lg shadow-[#F2383A]/20">
                      <div className="flex items-center justify-between">
                        <span id="hero-vault-label" className="text-xs font-mono-tech uppercase tracking-widest text-white/85">{state.heroLabel}</span>
                        <span id="hero-vault-status" className="text-[11px] font-mono-tech font-bold bg-white text-[#F2383A] px-2.5 py-0.5 rounded-full">{state.heroAutodeposit ? 'COMPOUNDING' : 'PAUSED'}</span>
                      </div>
      
                      <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div>
                          <div className="text-xs text-white/80">Projected 12-Month Earnings</div>
                          <div id="hero-vault-earnings" className="text-4xl sm:text-5xl font-black tracking-tight mt-1">{state.heroEarnings}</div>
                        </div>
                        <div className="sm:text-right">
                          <div className="text-xs text-white/80">Current Net APY</div>
                          <div id="hero-vault-apy" className="text-2xl sm:text-3xl font-black text-white mt-0.5">{state.heroApy}</div>
                        </div>
                      </div>
      
                      
                      <div className="mt-6 pt-4 border-t border-white/20">
                        <svg viewBox="0 0 360 72" className="w-full h-16 overflow-visible">
                          <defs>
                            <linearGradient id="yieldCurveFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
                              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          <path id="yield-area-path" d={state.heroCurveArea} fill="url(#yieldCurveFill)" />
                          <path id="yield-line-path" d={state.heroCurveLine} fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                          <circle id="yield-end-dot" cx="360" cy={state.heroCurveEnd} r="5" fill="#FFFFFF" />
                        </svg>
                        <div className="flex justify-between text-[10px] font-mono-tech text-white/75 mt-1">
                          <span>TODAY</span>
                          <span>MONTH 4</span>
                          <span>MONTH 8</span>
                          <span>MONTH 12</span>
                        </div>
                      </div>
                    </div>
      
                    
                    <div className="grid grid-cols-3 gap-2.5 mt-4">
                      <div className="bg-[#FBF9F8] rounded-2xl p-3.5 border border-[#231F20]/[0.05]">
                        <div className="text-[10px] font-mono-tech text-[#231F20]/50 uppercase">Daily Accrual</div>
                        <div id="hero-daily-val" className="text-sm font-extrabold text-[#231F20] mt-0.5">{state.heroDaily}</div>
                      </div>
                      <div className="bg-[#FBF9F8] rounded-2xl p-3.5 border border-[#231F20]/[0.05]">
                        <div className="text-[10px] font-mono-tech text-[#231F20]/50 uppercase">Monthly</div>
                        <div id="hero-monthly-val" className="text-sm font-extrabold text-[#231F20] mt-0.5">{state.heroMonthly}</div>
                      </div>
                      <div className="bg-[#FFF4F4] rounded-2xl p-3.5 border border-[#F2383A]/15">
                        <div className="text-[10px] font-mono-tech text-[#F2383A] uppercase font-bold">Liquidity</div>
                        <div className="text-sm font-extrabold text-[#F2383A] mt-0.5">Instant</div>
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
