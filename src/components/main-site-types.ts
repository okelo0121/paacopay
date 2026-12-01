import type { DisplayCurrencyCode } from './yield-page-types'

export type ForecastPeriod = '1m' | '6m' | '1y'

export type MainSiteState = {
  currencyCode: DisplayCurrencyCode
  balanceHidden: boolean
  previewTotalBalance: string
  previewUsdcBalance: string
  previewEurcBalance: string
  autodepositOn: boolean
  autodepositBadge: string
  autodepositDescription: string
  forecastPeriod: ForecastPeriod
  heroYieldAmount: string
  heroYieldSubtext: string
  heroSliderLabel: string
  heroDeposit: number
  countryCode: string
  heroPhone: string
  openFaqs: number[]
  toastMessage: string
  formatCurrency: (amount: number, decimals?: number) => string
  togglePreviewPrivacy: () => void
  toggleAutodeposit: (enabled: boolean) => void
  setForecastPeriod: (period: ForecastPeriod) => void
  setHeroDeposit: (amount: number) => void
  setCountryCode: (code: string) => void
  setHeroPhone: (phone: string) => void
  toggleFaq: (index: number) => void
  changeDisplayCurrency: (code: string) => void
  showToast: (message: string) => void
}
