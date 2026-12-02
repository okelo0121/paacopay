import { useEffect, useRef, useState } from 'react'
import '../site.css'
import MainFaqFooter from './MainFaqFooter'
import MainFeaturesSection from './MainFeaturesSection'
import MainHowItWorksSection from './MainHowItWorksSection'
import MainSecuritySection from './MainSecuritySection'
import MainSiteHeader from './MainSiteHeader'
import MainSiteHero from './MainSiteHero'
import MainTelemetrySection from './MainTelemetrySection'
import SiteToast from './SiteToast'
import useSiteMotion from './useSiteMotion'
import type { DisplayCurrencyCode } from './yield-page-types'
import type { ForecastPeriod, MainSiteState } from './main-site-types'

const currencies: Record<DisplayCurrencyCode, { symbol: string; rate: number }> = {
  USD: { symbol: '$', rate: 1 },
  EUR: { symbol: '€', rate: 0.92 },
  KES: { symbol: 'KSh ', rate: 129 },
}

const periodLabels: Record<ForecastPeriod, string> = {
  '1m': '1 month',
  '6m': '6 months',
  '1y': '1 year',
}

export default function PaacoSite() {
  useSiteMotion()

  const [currencyCode, setCurrencyCode] = useState<DisplayCurrencyCode>('USD')
  const [balanceHidden, setBalanceHidden] = useState(true)
  const [autodepositOn, setAutodepositOn] = useState(true)
  const [forecastPeriod, setForecastPeriod] = useState<ForecastPeriod>('1y')
  const [heroDeposit, setHeroDeposit] = useState(5000)
  const [countryCode, setCountryCode] = useState('+1')
  const [heroPhone, setHeroPhone] = useState('')
  const [openFaqs, setOpenFaqs] = useState<number[]>([])
  const [toastMessage, setToastMessage] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  const formatCurrency = (amount: number, decimals = 0) => {
    const currency = currencies[currencyCode]
    return `${currency.symbol}${(amount * currency.rate).toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`
  }

  const showToast = (message: string) => {
    setToastMessage(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastMessage(''), 3200)
  }

  const currencySymbol = currencies[currencyCode].symbol
  const formattedEarnings = formatCurrency(
    heroDeposit * (autodepositOn ? 0.042 : 0) * (
      forecastPeriod === '1m' ? 1 / 12 : forecastPeriod === '6m' ? 0.5 : 1
    ),
    2,
  )
  const activeApy = autodepositOn ? '4.20% illustrative APY' : '0.00% APY (Liquid Wallet)'
  const principalDescription = balanceHidden ? '•••• USDC' : `${formatCurrency(heroDeposit)} USDC`

  const site: MainSiteState = {
    currencyCode,
    balanceHidden,
    previewTotalBalance: balanceHidden ? `${currencySymbol}••••` : formatCurrency(5420.5, 2),
    previewUsdcBalance: balanceHidden ? '••••' : formatCurrency(5000, 2),
    previewEurcBalance: balanceHidden ? '••••' : '€388.10',
    autodepositOn,
    autodepositBadge: autodepositOn ? 'DEPOSITED' : 'LIQUID',
    autodepositDescription: autodepositOn
      ? 'Simulating Morpho vault deposit (4.20% sample APY)'
      : 'Simulated liquid USDC in wallet (0.00% APY)',
    forecastPeriod,
    heroYieldAmount: `+${formattedEarnings}`,
    heroYieldSubtext: `Illustrative USDC in ${periodLabels[forecastPeriod]} at ${activeApy} on ${principalDescription}`,
    heroSliderLabel: `${formatCurrency(heroDeposit)} USDC`,
    heroDeposit,
    countryCode,
    heroPhone,
    openFaqs,
    toastMessage,
    formatCurrency,
    togglePreviewPrivacy: () => setBalanceHidden((hidden) => !hidden),
    toggleAutodeposit: (enabled) => {
      setAutodepositOn(enabled)
      showToast(enabled
        ? 'Preview: simulating USDC deposited into a Morpho vault'
        : 'Preview: simulating liquid USDC held in your wallet')
    },
    setForecastPeriod,
    setHeroDeposit,
    setCountryCode,
    setHeroPhone,
    toggleFaq: (index) => setOpenFaqs((current) =>
      current.includes(index) ? current.filter((item) => item !== index) : [...current, index],
    ),
    changeDisplayCurrency: (code) => {
      if (code !== 'USD' && code !== 'EUR' && code !== 'KES') return
      setCurrencyCode(code)
      showToast(`Display currency updated to ${code}`)
    },
    showToast,
  }

  return (
    <div className="selection:bg-[#F2383A] selection:text-white">
      <MainSiteHeader />
      <main className="relative">
        <MainSiteHero site={site} />
        <MainTelemetrySection />
        <MainHowItWorksSection />
        <MainFeaturesSection />
        <MainSecuritySection />
        <MainFaqFooter site={site} />
      </main>
      <SiteToast message={site.toastMessage} />
    </div>
  )
}
