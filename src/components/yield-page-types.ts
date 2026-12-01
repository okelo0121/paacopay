export type YieldAsset = 'USDC' | 'EURC'
export type AllocationRegime = 'balanced' | 'treasury'
export type DisplayCurrencyCode = 'USD' | 'EUR' | 'KES'

export type YieldPageState = {
  heroAsset: YieldAsset
  heroAutodeposit: boolean
  heroLabel: string
  heroEarnings: string
  heroApy: string
  heroDaily: string
  heroMonthly: string
  heroCurveLine: string
  heroCurveArea: string
  heroCurveEnd: string
  currencyCode: DisplayCurrencyCode
  allocationRegime: AllocationRegime
  allocationWeights: [number, number, number]
  allocationApy: string
  allocationCaption: string
  simInitial: number
  simMonthly: number
  simYears: 1 | 3 | 5 | 10
  simInitialLabel: string
  simMonthlyLabel: string
  simPaacoTotal: string
  simPrincipal: string
  simPaacoYield: string
  simBankTotal: string
  simBankYield: string
  simAdvantage: string
  openFaqs: number[]
  toastMessage: string
  selectHeroAsset: (asset: YieldAsset) => void
  toggleHeroAutodeposit: (enabled: boolean) => void
  setAllocationRegime: (regime: AllocationRegime) => void
  setSimInitial: (value: number) => void
  setSimMonthly: (value: number) => void
  setSimYears: (years: 1 | 3 | 5 | 10) => void
  toggleFaq: (index: number) => void
  changeDisplayCurrency: (code: string) => void
  showToast: (message: string) => void
}
