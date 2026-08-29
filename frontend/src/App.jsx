import { useEffect, useState } from 'react'
import { Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import PinLogin from './components/PinLogin'
import QuickAddButton from './components/QuickAddButton'
import Dashboard from './pages/Dashboard'
import Income from './pages/Income'
import LoansDues from './pages/LoansDues'
import Savings from './pages/Savings'
import MutualFunds from './pages/MutualFunds'
import Expenses from './pages/Expenses'
import Settings from './pages/Settings'

export default function App() {
  const [authed, setAuthed] = useState(false)
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  // Simple session persistence for the current browser tab/session.
  useEffect(() => {
    if (sessionStorage.getItem('authed') === 'true') setAuthed(true)
  }, [])

  const handleAuthSuccess = () => {
    sessionStorage.setItem('authed', 'true')
    setAuthed(true)
  }

  if (!authed) {
    return <PinLogin onSuccess={handleAuthSuccess} />
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard key={refreshKey} />} />
          <Route path="/income" element={<Income />} />
          <Route path="/loans-dues" element={<LoansDues />} />
          <Route path="/savings" element={<Savings />} />
          <Route path="/mutual-funds" element={<MutualFunds />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/settings" element={<Settings theme={theme} setTheme={setTheme} />} />
        </Routes>
      </div>
      <QuickAddButton onSaved={() => setRefreshKey((k) => k + 1)} />
    </div>
  )
}
