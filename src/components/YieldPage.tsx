import { useEffect, useRef, useState } from 'react'
import '../site.css'
import CompoundingSimulatorSection from './CompoundingSimulatorSection'
import MainSiteHeader from './MainSiteHeader'
import ReserveLedgerSection from './ReserveLedgerSection'
import YieldBrandSymbols from './YieldBrandSymbols'
import YieldFaqFooter from './YieldFaqFooter'
import YieldHeroSection from './YieldHeroSection'
import YieldRiskSection from './YieldRiskSection'
import YieldRoutingSection from './YieldRoutingSection'
import SiteToast from './SiteToast'
import useSiteMotion from './useSiteMotion'
import type {
  AllocationRegime,
  DisplayCurrencyCode,
  YieldAsset,
  YieldPageState,
} from './yield-page-types'

const currencies: Record<DisplayCurrencyCode, { symbol: string; rate: number }> = {
  USD: { symbol: '$', rate: 1 },
  EUR: { symbol: '€', rate: 0.92 },
  KES: { symbol: 'KSh ', rate: 129 },
}

const assets: Record<YieldAsset, { apy: number; label: string; baseBalance: number }> = {
  USDC: { apy: 0.042, label: 'ACTIVE USDC RESERVE', baseBalance: 10000 },
  EURC: { apy: 0.0385, label: 'ACTIVE EURC RESERVE', baseBalance: 10000 },
}

const bankApy = 0.0045

export default function YieldPage() {
  const [heroAsset, setHeroAsset] = useState<YieldAsset>('USDC')
  const [heroAutodeposit, setHeroAutodeposit] = useState(true)
  const [internalCurrencyCode, setInternalCurrencyCode] = useState<DisplayCurrencyCode>('USD')
  const currencyCode = internalCurrencyCode
  const [allocationRegime, setAllocationRegime] = useState<AllocationRegime>('balanced')
  const [simInitial, setSimInitial] = useState(5000)
  const [simMonthly, setSimMonthly] = useState(250)
  const [simYears, setSimYears] = useState<1 | 3 | 5 | 10>(3)
  const [openFaqs, setOpenFaqs] = useState<number[]>([])
  const [toastMessage, setToastMessage] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useSiteMotion()

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  const formatMoney = (amount: number, decimals = 0, customSymbol: string | null = null) => {
    const currency = currencies[currencyCode]
    const symbol = customSymbol || currency.symbol
    const value = customSymbol ? amount : amount * currency.rate
    return `${symbol}${value.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`
  }

  const showToast = (message: string) => {
    setToastMessage(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastMessage(''), 3200)
  }

  const activeApy = heroAutodeposit ? assets[heroAsset].apy : 0
  const annualEarnings = assets[heroAsset].baseBalance * activeApy
  const heroSymbol = heroAsset === 'EURC' ? '€' : null
  const months = simYears * 12
  const paacoMonthlyRate = 0.042 / 12
  const bankMonthlyRate = bankApy / 12
  const paacoTotal = simInitial * Math.pow(1 + paacoMonthlyRate, months)
    + (simMonthly > 0
      ? simMonthly * ((Math.pow(1 + paacoMonthlyRate, months) - 1) / paacoMonthlyRate)
      : 0)
  const bankTotal = simInitial * Math.pow(1 + bankMonthlyRate, months)
    + (simMonthly > 0
      ? simMonthly * ((Math.pow(1 + bankMonthlyRate, months) - 1) / bankMonthlyRate)
      : 0)
  const principalTotal = simInitial + simMonthly * months
  const paacoYield = Math.max(0, paacoTotal - principalTotal)
  const bankYield = Math.max(0, bankTotal - principalTotal)
  const extraYield = Math.max(0, paacoYield - bankYield)
  const allocationWeights: [number, number, number] = allocationRegime === 'balanced'
    ? [54, 32, 14]
    : [24, 64, 12]

  const state: YieldPageState = {
    heroAsset,
    heroAutodeposit,
    heroLabel: assets[heroAsset].label,
    heroEarnings: `+${formatMoney(annualEarnings, 2, heroSymbol)}`,
    heroApy: `${(activeApy * 100).toFixed(2)}%`,
    heroDaily: `+${formatMoney(annualEarnings / 365, 2, heroSymbol)}`,
    heroMonthly: `+${formatMoney(annualEarnings / 12, 2, heroSymbol)}`,
    heroCurveLine: heroAutodeposit
      ? 'M 0 62 Q 110 52, 210 34 T 360 10'
      : 'M 0 62 Q 110 62, 210 62 T 360 62',
    heroCurveArea: heroAutodeposit
      ? 'M 0 62 Q 110 52, 210 34 T 360 10 L 360 72 L 0 72 Z'
      : 'M 0 62 Q 110 62, 210 62 T 360 62 L 360 72 L 0 72 Z',
    heroCurveEnd: heroAutodeposit ? '10' : '62',
    currencyCode,
    allocationRegime,
    allocationWeights,
    allocationApy: allocationRegime === 'balanced' ? '4.20%' : '4.03%',
    allocationCaption: allocationRegime === 'balanced'
      ? 'DYNAMIC RATE-OPTIMIZED ROUTING'
      : 'CONSERVATIVE U.S. TREASURY WEIGHTING',
    simInitial,
    simMonthly,
    simYears,
    simInitialLabel: formatMoney(simInitial),
    simMonthlyLabel: `+${formatMoney(simMonthly)} / mo`,
    simPaacoTotal: formatMoney(paacoTotal),
    simPrincipal: formatMoney(principalTotal),
    simPaacoYield: `+${formatMoney(paacoYield)}`,
    simBankTotal: formatMoney(bankTotal),
    simBankYield: formatMoney(bankYield),
    simAdvantage: `+${formatMoney(extraYield)} extra with Paaco`,
    openFaqs,
    toastMessage,
    selectHeroAsset: setHeroAsset,
    toggleHeroAutodeposit: (enabled) => {
      setHeroAutodeposit(enabled)
      showToast(enabled
        ? 'Illustrative yield simulation ON'
        : 'Illustrative yield simulation paused — liquid balance shown')
    },
    setAllocationRegime: (regime) => {
      setAllocationRegime(regime)
      showToast(regime === 'balanced'
        ? 'Switched to Optimal Split (4.20% Blended APY)'
        : 'Simulated Max T-Bill Safety split (64% U.S. Treasuries)')
    },
    setSimInitial,
    setSimMonthly,
    setSimYears,
    toggleFaq: (index) => setOpenFaqs((current) =>
      current.includes(index) ? current.filter((item) => item !== index) : [...current, index],
    ),
    changeDisplayCurrency: (code) => {
      if (code !== 'USD' && code !== 'EUR' && code !== 'KES') return
      setInternalCurrencyCode(code)
      showToast(`Display currency switched to ${code}`)
    },
    showToast,
  }

  return (
    <div className="selection:bg-[#F2383A] selection:text-white">
      <YieldBrandSymbols />
      <MainSiteHeader />
      <main className="relative">
        <YieldHeroSection state={state} />
        <YieldRoutingSection />
        <ReserveLedgerSection state={state} />
        <CompoundingSimulatorSection state={state} />
        <YieldRiskSection />
        <YieldFaqFooter state={state} />
      </main>
      <SiteToast message={state.toastMessage} />
    </div>
  )
}
