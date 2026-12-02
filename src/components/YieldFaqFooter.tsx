import type { YieldPageState } from './yield-page-types'
import SiteFooter from './SiteFooter'

type Props = { state: YieldPageState }

export default function YieldFaqFooter({ state }: Props) {
  return (
      <div className="oval-sheet relative z-[49] white-oval-bg pt-20 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-[#231F20]/15 mx-auto mb-10"></div>
      
            
            <section id="faq" className="pb-24 reveal-up">
              <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-12">
                  <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">Yield FAQ</span>
                  <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-[#231F20] mt-2 uppercase">
                    Everything about earning.
                  </h2>
                </div>
      
                <div className="space-y-3">
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => state.toggleFaq(0)} aria-expanded={state.openFaqs.includes(0)} aria-controls="faq-body-0" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>How often is my yield paid out and compounded?</span>
                      <span id="faq-icon-0" className="text-xl text-[#F2383A] transition-transform duration-200">{state.openFaqs.includes(0) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-0" className={`${state.openFaqs.includes(0) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Yield accrues continuously with every Circle Arc block (~380ms). As borrowers repay interest into the reserve pools, the exchange rate of your vault position increases automatically—meaning your earnings compound without requiring you to claim rewards.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => state.toggleFaq(1)} aria-expanded={state.openFaqs.includes(1)} aria-controls="faq-body-1" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>What fees apply when depositing or withdrawing?</span>
                      <span id="faq-icon-1" className="text-xl text-[#F2383A] transition-transform duration-200">{state.openFaqs.includes(1) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-1" className={`${state.openFaqs.includes(1) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Paaco Pay does not charge a monthly account fee. Standard Arc network gas fees (paid in liquid USDC) apply when you sign a deposit or withdrawal user operation, and live vault rates are quoted directly from Morpho via Circle EarnKit.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => state.toggleFaq(2)} aria-expanded={state.openFaqs.includes(2)} aria-controls="faq-body-2" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>Do I stay in control of every vault deposit and withdrawal?</span>
                      <span id="faq-icon-2" className="text-xl text-[#F2383A] transition-transform duration-200">{state.openFaqs.includes(2) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-2" className={`${state.openFaqs.includes(2) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Yes. Nothing moves automatically without your signature. You choose the Morpho vault, review the live EarnKit deposit or withdrawal quote, and authorize each action with your device passkey.
                    </div>
                  </div>
      
                  <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
                    <button onClick={() => state.toggleFaq(3)} aria-expanded={state.openFaqs.includes(3)} aria-controls="faq-body-3" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                      <span>Is there a minimum balance or lockup period?</span>
                      <span id="faq-icon-3" className="text-xl text-[#F2383A] transition-transform duration-200">{state.openFaqs.includes(3) ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-3" className={`${state.openFaqs.includes(3) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                      Vault positions have no fixed lockup and can be withdrawn back to your wallet whenever vault liquidity is available. Keep a small amount of liquid USDC in your wallet to cover Arc network gas when withdrawing.
                    </div>
                  </div>
                </div>
              </div>
            </section>
      
            
            <SiteFooter
              variant="yield"
              currencyCode={state.currencyCode}
              changeDisplayCurrency={state.changeDisplayCurrency}
              showToast={state.showToast}
            />
          </div>
  )
}
