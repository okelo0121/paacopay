export default function MainSecuritySection() {
  return (
    <>
      <section id="security" className="oval-sheet oval-sheet-sticky z-[48] coral-chevron-bg text-white py-20 lg:py-24 overflow-hidden">
            <div className="w-14 h-1.5 rounded-full bg-white/30 mx-auto mb-10"></div>
      
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <div className="max-w-3xl mb-14 reveal-up">
                <span className="text-xs font-mono-tech font-bold uppercase tracking-widest text-white/85">Architecture &amp; Custody</span>
                <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white mt-2 uppercase leading-[1.02]">
                  Self-custodial smart accounts with explicit signing.
                </h2>
                <p className="text-white/85 text-lg mt-4 leading-relaxed">
                  Every transfer, vault deposit, withdrawal, swap, and bridge requires your explicit biometric passkey signature inside your Circle Modular Wallet. There is no custodial backend.
                </p>
              </div>
      
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 bg-white text-[#231F20] rounded-[2.75rem] p-8 sm:p-10 shadow-2xl shadow-red-950/20 flex flex-col justify-between reveal-up">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-mono-tech font-semibold uppercase tracking-wider text-[#F2383A]">Client-Side &amp; Passkey Guardrails</span>
                      <span className="text-xs font-mono-tech text-[#231F20]/45">ARC TESTNET PROTOTYPE</span>
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-bold text-[#231F20] leading-snug">
                      "Nothing moves from your smart account without your passkey signature."
                    </h3>
                    <p className="text-[#231F20]/65 mt-4 leading-relaxed">
                      Paaco Pay runs purely in your browser with no account server. Vault deposits and withdrawals use Circle Earn Kit with EIP-5792 atomic batching and client-side target/value checks, while recovery uses a 12-word backup phrase you keep offline.
                    </p>
                  </div>
      
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-8 pt-6 border-t border-[#231F20]/[0.06]">
                    <div className="bg-[#FBF9F8] rounded-3xl p-4">
                      <div className="text-xs font-mono-tech text-[#F2383A] font-bold">USER-APPROVED</div>
                      <div className="text-sm font-semibold text-[#231F20] mt-1">One passkey prompt for batched approve + deposit/swap/bridge</div>
                    </div>
                    <div className="bg-[#FFF4F4] rounded-3xl p-4">
                      <div className="text-xs font-mono-tech text-[#F2383A] font-bold">RECOVERABLE</div>
                      <div className="text-sm font-semibold text-[#231F20] mt-1">12-word recovery backup &amp; onchain revocation of lost passkeys</div>
                    </div>
                  </div>
                </div>
      
                <div className="lg:col-span-5 grid grid-cols-1 gap-4 reveal-up">
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">Self-Custodial by Design</h3>
                      <span className="text-xs font-mono-tech text-white/80">01</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      Your passkey stays in your device's hardware enclave and your 12-word recovery phrase is never stored by the app.
                    </p>
                  </div>
      
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">Built on Circle Arc Testnet</h3>
                      <span className="text-xs font-mono-tech text-white/80">02</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      Deterministic sub-second finality and native USDC gas fees—no separate volatile gas token needed.
                    </p>
                  </div>
      
                  <div className="bg-white/14 backdrop-blur-md rounded-[2.25rem] p-6 sm:p-7 border border-white/20">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-white">Testnet Prototype Disclosure</h3>
                      <span className="text-xs font-mono-tech text-white/80">03</span>
                    </div>
                    <p className="text-sm text-white/85 leading-relaxed">
                      This application is an Arc Testnet prototype for evaluation only—not an audited mainnet product and not investment advice.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
    </>
  )
}
