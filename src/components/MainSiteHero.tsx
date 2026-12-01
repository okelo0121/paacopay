import type { MainSiteState } from './main-site-types'
import { PAACO_APP_URL } from '../app-links'

type Props = { site: MainSiteState }

export default function MainSiteHero({ site }: Props) {
  return (
    <>
      <section className="oval-sheet oval-sheet-sticky z-10 alabaster-lattice-bg !rounded-none !shadow-none pt-10 pb-20 lg:pt-14 lg:pb-24 overflow-hidden">
            <canvas id="hero-network-canvas" className="absolute inset-0 w-full h-full pointer-events-none opacity-80"></canvas>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
      
                
                <div className="lg:col-span-6 space-y-7 text-center lg:text-left reveal-up">
                  <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white border border-[#F2383A]/20 text-[12px] font-mono-tech font-semibold text-[#231F20] shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-[#F2383A] animate-pulse"></span>
                    CIRCLE ARC • 4.20% APY
                  </div>
      
                  <h1 className="text-5xl sm:text-6xl xl:text-[66px] font-black tracking-tight text-[#231F20] leading-[0.98] uppercase">
                    Powerful for savers. <span className="text-[#F2383A]">Effortless</span> for everyone.
                  </h1>
      
                  <p className="text-lg sm:text-xl text-[#231F20]/70 max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal">
                    Put idle dollars to work automatically. Send and save USDC globally with a single biometric passkey—zero seed phrases, zero lockups, sub-second finality.
                  </p>
      
                  
                  <div className="max-w-md mx-auto lg:mx-0 space-y-3 pt-1">
                    <div className="flex items-center bg-white border border-[#231F20]/10 rounded-full p-1.5 shadow-lg shadow-[#F2383A]/[0.06] focus-within:border-[#F2383A] focus-within:ring-4 focus-within:ring-[#F2383A]/10 transition-all">
                      <div className="relative flex items-center pl-3.5 pr-2 border-r border-[#231F20]/10">
                        <select id="country-code" value={site.countryCode} onChange={(event) => site.setCountryCode(event.currentTarget.value)} aria-label="Country code" className="appearance-none bg-transparent text-sm font-semibold text-[#231F20] pr-5 py-2 focus:outline-none cursor-pointer">
                          <option value="+254">🇰🇪 +254</option>
                          <option value="+1">🇺🇸 +1</option>
                          <option value="+44">🇬🇧 +44</option>
                          <option value="+234">🇳🇬 +234</option>
                          <option value="+49">🇩🇪 +49</option>
                        </select>
                        <svg className="w-3.5 h-3.5 text-[#231F20]/50 absolute right-1.5 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                      <input
                        id="hero-phone-input"
                        type="tel"
                        value={site.heroPhone}
                        onChange={(event) => site.setHeroPhone(event.currentTarget.value)}
                        placeholder="Phone number, e.g. 415 555 0100" className="w-full px-3.5 py-2.5 text-sm sm:text-base text-[#231F20] placeholder-[#231F20]/35 bg-transparent focus:outline-none"
                      />
                    </div>
      
                    <a href={PAACO_APP_URL} className="w-full flex items-center justify-center gap-2.5 bg-[#F2383A] hover:bg-[#DC2626] text-white font-semibold text-base py-4 px-6 rounded-full shadow-xl shadow-[#F2383A]/25 transition-all active:scale-[0.99]"
                    >
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
                      </svg>
                      Start with Passkey
                    </a>
      
                    <div className="flex items-center justify-center lg:justify-start gap-2 pt-1 text-xs text-[#231F20]/60">
                      <svg className="w-3.5 h-3.5 text-[#F2383A]" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                      </svg>
                      <span>Already have an account?</span>
                      <a href={PAACO_APP_URL} className="font-semibold text-[#F2383A] underline underline-offset-2 hover:text-[#DC2626]">
                        Sign in with passkey
                      </a>
                    </div>
                  </div>
                </div>
      
                
                <div className="lg:col-span-6 reveal-up" style={{ transitionDelay: '120ms' }}>
                  <div className="bg-white/95 backdrop-blur-md rounded-[2.75rem] p-4 sm:p-5 shadow-[0_32px_70px_-15px_rgba(242,56,58,0.14)] border border-[#F2383A]/15">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
      
                      
                      <div className="sm:col-span-6 bg-[#FBF9F8] rounded-[2.25rem] p-5 flex flex-col justify-between border border-[#231F20]/[0.06]">
                        <div>
                          <div className="flex items-center justify-between mb-5">
                            <img src="/paaco.png" alt="Paaco" className="w-8 h-8 shrink-0 object-contain" />
                            <span className="text-[11px] font-mono-tech font-semibold text-[#231F20]/60 bg-white px-2.5 py-1 rounded-full border border-[#231F20]/[0.08]">
                              0x9e04...03c8
                            </span>
                          </div>
      
                          <div className="mb-5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-medium text-[#231F20]/55">Total balance</span>
                              <span className="text-[11px] font-semibold text-[#F2383A]">+4.20% APY</span>
                            </div>
                            <div className="flex items-center gap-2.5 mt-1">
                              <span id="preview-total-balance" className="text-3xl font-extrabold tracking-tight text-[#231F20]">{site.previewTotalBalance}</span>
                              <button
                                id="privacy-toggle-btn" onClick={() => site.togglePreviewPrivacy()}
                                aria-label="Toggle balance privacy" className="p-1.5 rounded-full text-[#231F20]/50 hover:text-[#F2383A] hover:bg-white transition-colors"
                                title="Show or hide balances"
                              >
                                <svg id="eye-icon-hidden" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                </svg>
                                <svg id="eye-icon-visible" className="w-4 h-4 hidden" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                            </div>
                          </div>
      
                          
                          <div className="bg-white rounded-3xl p-3.5 border border-[#231F20]/[0.06] mb-4 flex items-center justify-between">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-[#231F20]">Autodeposit</span>
                                <span id="autodeposit-badge" className={`text-[10px] font-mono-tech font-semibold ${site.autodepositOn ? 'text-[#F2383A]' : 'text-[#231F20]/45'}`}>{site.autodepositBadge}</span>
                              </div>
                              <p id="autodeposit-desc" className="text-[11px] text-[#231F20]/55 mt-0.5">{site.autodepositDescription}</p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input id="autodeposit-toggle" type="checkbox" checked={site.autodepositOn} onChange={(event) => site.toggleAutodeposit(event.currentTarget.checked)} className="sr-only toggle-checkbox" />
                              <div className="toggle-label w-11 h-6 bg-[#231F20]/15 rounded-full transition-colors duration-200 flex items-center px-0.5">
                                <div className="toggle-dot w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200"></div>
                              </div>
                            </label>
                          </div>
      
                          
                          <div className="grid grid-cols-3 gap-2 mb-4">
                            <a href={PAACO_APP_URL} className="flex flex-col items-center gap-1 group">
                              <span className="w-10 h-10 rounded-full bg-white group-hover:bg-[#F2383A] group-hover:text-white text-[#231F20] flex items-center justify-center transition-colors shadow-xs border border-[#231F20]/[0.06]">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M17 7H8M17 7v9" /></svg>
                              </span>
                              <span className="text-[11px] font-medium text-[#231F20]/70">Send</span>
                            </a>
                            <a href={PAACO_APP_URL} className="flex flex-col items-center gap-1 group">
                              <span className="w-10 h-10 rounded-full bg-white group-hover:bg-[#F2383A] group-hover:text-white text-[#231F20] flex items-center justify-center transition-colors shadow-xs border border-[#231F20]/[0.06]">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M5 20h14" /></svg>
                              </span>
                              <span className="text-[11px] font-medium text-[#231F20]/70">Receive</span>
                            </a>
                            <a href={PAACO_APP_URL} className="flex flex-col items-center gap-1 group">
                              <span className="w-10 h-10 rounded-full bg-white group-hover:bg-[#F2383A] group-hover:text-white text-[#231F20] flex items-center justify-center transition-colors shadow-xs border border-[#231F20]/[0.06]">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" /></svg>
                              </span>
                              <span className="text-[11px] font-medium text-[#231F20]/70">Swap</span>
                            </a>
                          </div>
                        </div>
      
                        
                        <div className="space-y-2">
                          <div className="bg-white rounded-2xl p-3 flex items-center justify-between border border-[#231F20]/[0.05]">
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-full bg-[#F2383A] text-white text-xs font-bold flex items-center justify-center">U</span>
                              <div>
                                <div className="text-xs font-bold text-[#231F20]">USDC</div>
                                <div className="text-[10px] text-[#231F20]/50">USD Coin • Arc</div>
                              </div>
                            </div>
                            <span id="preview-usdc-bal" className="text-xs font-bold text-[#231F20] tracking-wider">{site.previewUsdcBalance}</span>
                          </div>
      
                          <div className="bg-white rounded-2xl p-3 flex items-center justify-between border border-[#231F20]/[0.05]">
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-full bg-[#231F20] text-white text-xs font-bold flex items-center justify-center">E</span>
                              <div>
                                <div className="text-xs font-bold text-[#231F20]">EURC</div>
                                <div className="text-[10px] text-[#231F20]/50">Euro Coin • Arc</div>
                              </div>
                            </div>
                            <span id="preview-eurc-bal" className="text-xs font-bold text-[#231F20] tracking-wider">{site.previewEurcBalance}</span>
                          </div>
                        </div>
                      </div>
      
                      
                      <div className="sm:col-span-6 coral-chevron-bg rounded-[2.25rem] p-5 text-white flex flex-col justify-between shadow-lg shadow-[#F2383A]/20">
                        <div>
                          <div className="flex items-center justify-between bg-white/15 backdrop-blur-xs rounded-full p-1 mb-5">
                            <button onClick={() => site.setForecastPeriod('1m')} id="tab-1m" className={`forecast-tab flex-1 text-[11px] font-semibold py-1.5 rounded-full transition-all ${site.forecastPeriod === '1m' ? 'bg-white text-[#F2383A] shadow-xs' : 'text-white/85 hover:text-white'}`}>1M</button>
                            <button onClick={() => site.setForecastPeriod('6m')} id="tab-6m" className={`forecast-tab flex-1 text-[11px] font-semibold py-1.5 rounded-full transition-all ${site.forecastPeriod === '6m' ? 'bg-white text-[#F2383A] shadow-xs' : 'text-white/85 hover:text-white'}`}>6M</button>
                            <button onClick={() => site.setForecastPeriod('1y')} id="tab-1y" className={`forecast-tab flex-1 text-[11px] font-semibold py-1.5 rounded-full transition-all ${site.forecastPeriod === '1y' ? 'bg-white text-[#F2383A] shadow-xs' : 'text-white/85 hover:text-white'}`}>1Y</button>
                          </div>
      
                          <div className="text-[11px] font-bold tracking-widest uppercase text-white/85">Estimated Earnings</div>
                          <div id="hero-yield-amount" className="text-4xl sm:text-[42px] font-black tracking-tight mt-1 leading-none">{site.heroYieldAmount}</div>
                          <p id="hero-yield-subtext" className="text-xs text-white/90 mt-2">{site.heroYieldSubtext}</p>
      
                          <div className="mt-5 bg-white/15 rounded-2xl p-3.5 backdrop-blur-xs border border-white/15">
                            <div className="flex justify-between text-[11px] font-semibold mb-2">
                              <span>Simulate deposit</span>
                              <span id="hero-slider-label">{site.heroSliderLabel}</span>
                            </div>
                            <input
                              id="hero-deposit-slider"
                              type="range"
                              min="100"
                              max="25000"
                              step="100"
                              value={site.heroDeposit} onChange={(event) => site.setHeroDeposit(Number(event.currentTarget.value))} className="w-full red-card-slider"
                            />
                          </div>
                        </div>
      
                        <div className="mt-5">
                          <a href={PAACO_APP_URL} className="w-full bg-white hover:bg-[#FFF4F4] text-[#F2383A] font-bold text-sm py-3.5 rounded-full transition-all shadow-md active:scale-95"
                          >
                            Deposit USDC
                          </a>
                          <p className="text-[10px] text-white/75 text-center mt-2.5 leading-snug">
                            Non-custodial smart account. Withdraw anytime.
                          </p>
                        </div>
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
