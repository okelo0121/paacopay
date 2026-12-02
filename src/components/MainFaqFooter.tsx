import type { MainSiteState } from './main-site-types'
import SiteFooter from './SiteFooter'

type Props = { site: MainSiteState }

export default function MainFaqFooter({ site }: Props) {
  return (
    <div className="oval-sheet relative z-[49] white-oval-bg pt-20 overflow-hidden">
      <div className="w-14 h-1.5 rounded-full bg-[#231F20]/15 mx-auto mb-10"></div>

      <section id="faq" className="pb-24 reveal-up">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-[#F2383A]">FAQ</span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-[#231F20] mt-2 uppercase">
              Questions? Answers.
            </h2>
          </div>

          <div className="space-y-3" id="faq-container">
            <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
              <button onClick={() => site.toggleFaq(0)} aria-expanded={site.openFaqs.includes(0)} aria-controls="faq-body-0" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                <span>What is a passkey wallet and how does recovery work?</span>
                <span id="faq-icon-0" className="text-xl text-[#F2383A] transition-transform duration-200">{site.openFaqs.includes(0) ? '−' : '+'}</span>
              </button>
              <div id="faq-body-0" className={`${site.openFaqs.includes(0) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                A passkey uses your device's built-in biometric hardware (Face ID, Touch ID, or Windows Hello) to sign ERC-4337 transactions from your Circle Modular Wallet. You also set up a 12-word BIP-39 recovery phrase offline so you can authorize a new passkey if your device is lost and revoke compromised passkeys onchain.
              </div>
            </div>

            <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
              <button onClick={() => site.toggleFaq(1)} aria-expanded={site.openFaqs.includes(1)} aria-controls="faq-body-1" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                <span>How do Morpho savings vaults work, and can I withdraw anytime?</span>
                <span id="faq-icon-1" className="text-xl text-[#F2383A] transition-transform duration-200">{site.openFaqs.includes(1) ? '−' : '+'}</span>
              </button>
              <div id="faq-body-1" className={`${site.openFaqs.includes(1) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                You browse live Arc Testnet USDC vaults surfaced by Circle Earn Kit and approve + deposit in a single batched passkey transaction. Withdrawals return USDC directly to your wallet at any time, subject to vault liquidity and a small USDC network fee.
              </div>
            </div>

            <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
              <button onClick={() => site.toggleFaq(2)} aria-expanded={site.openFaqs.includes(2)} aria-controls="faq-body-2" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                <span>Is this live on mainnet, and can Paaco Pay move my funds?</span>
                <span id="faq-icon-2" className="text-xl text-[#F2383A] transition-transform duration-200">{site.openFaqs.includes(2) ? '−' : '+'}</span>
              </button>
              <div id="faq-body-2" className={`${site.openFaqs.includes(2) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                Paaco Pay currently runs on Arc Testnet only (balances have no real value). Everything runs in your browser against your self-custodial Circle smart account—Paaco Pay has no backend custody and cannot move funds without your passkey signature.
              </div>
            </div>

            <div className="bg-[#FBF9F8] rounded-3xl border border-[#231F20]/[0.07] overflow-hidden">
              <button onClick={() => site.toggleFaq(3)} aria-expanded={site.openFaqs.includes(3)} aria-controls="faq-body-3" className="w-full px-6 py-5 text-left flex items-center justify-between font-bold text-[#231F20] hover:text-[#F2383A] transition-colors">
                <span>Do I need a separate crypto token to pay for gas fees?</span>
                <span id="faq-icon-3" className="text-xl text-[#F2383A] transition-transform duration-200">{site.openFaqs.includes(3) ? '−' : '+'}</span>
              </button>
              <div id="faq-body-3" className={`${site.openFaqs.includes(3) ? '' : 'hidden'} px-6 pb-5 text-sm text-[#231F20]/70 leading-relaxed`}>
                No. Because we run natively on Circle Arc, network fees are priced in predictable sub-penny amounts and paid directly in USDC. You never need to hold or manage a separate volatile gas token.
              </div>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter
        variant="home"
        currencyCode={site.currencyCode}
        changeDisplayCurrency={site.changeDisplayCurrency}
        showToast={site.showToast}
      />
    </div>
  )
}
