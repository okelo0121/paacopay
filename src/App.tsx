import { useEffect } from 'react'
import PaacoSite from './components/PaacoSite'
import YieldPage from './components/YieldPage'

function App() {
  const isYieldPage = window.location.pathname.replace(/\/+$/, '') === '/yield'

  useEffect(() => {
    document.title = isYieldPage
      ? 'Paaco Save & Yield — Automated Stablecoin Yield'
      : 'Paaco Pay — Save & Send Global Money'
  }, [isYieldPage])

  return isYieldPage ? <YieldPage /> : <PaacoSite />
}

export default App
