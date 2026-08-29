import { useState } from 'react'
import { API_BASE_URL } from '../utils/api'
import api from '../utils/api'

export default function Settings({ theme, setTheme }) {
  const [error, setError] = useState('')

  const download = (path) => {
    window.open(`${API_BASE_URL}${path}`, '_blank')
  }

  const resetPin = async () => {
    if (!confirm('This will remove your PIN so you can set up a new one. Your financial data will NOT be deleted. Continue?')) return
    try {
      await api.post('/api/auth/reset')
      sessionStorage.removeItem('authed')
      window.location.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div>
      <div className="topbar"><h1>Settings</h1></div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="section-title">Appearance</div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTheme('light')}>☀️ Light</button>
          <button className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTheme('dark')}>🌙 Dark</button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="section-title">Export & Backup</div>
        <p className="text-muted">Download your data anytime. Everything stays on your computer — nothing is uploaded anywhere.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
          <button className="btn btn-outline" onClick={() => download('/api/export/json')}>⬇ Full Backup (JSON)</button>
          <button className="btn btn-outline" onClick={() => download('/api/export/excel')}>⬇ Excel Report</button>
          <button className="btn btn-outline" onClick={() => download('/api/export/pdf')}>⬇ PDF Summary</button>
        </div>
        <p className="text-muted" style={{ marginTop: 14, fontSize: '0.85rem' }}>Need a single table as CSV? Visit e.g. <code>{API_BASE_URL}/api/export/csv/expenses</code> in your browser.</p>
      </div>

      <div className="card">
        <div className="section-title">Security</div>
        <p className="text-muted">Forgot your PIN, or want to change it? Reset it below (your financial data is kept safe).</p>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-red" onClick={resetPin}>Reset PIN</button>
      </div>
    </div>
  )
}
