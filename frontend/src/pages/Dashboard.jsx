import { useEffect, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import api from '../utils/api'
import { formatCompactINR, formatINR } from '../utils/format'
import StatCard from '../components/StatCard'

export default function Dashboard() {
  const [summary, setSummary] = useState(null)
  const [trend, setTrend] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [s, t] = await Promise.all([
        api.get('/api/dashboard/summary'),
        api.get('/api/dashboard/net-worth-trend'),
      ])
      setSummary(s.data)
      setTrend(t.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <p className="text-muted">Loading your dashboard…</p>
  if (error) return <p className="error-text">{error}</p>
  if (!summary) return null

  return (
    <div>
      <div className="topbar">
        <h1>Dashboard</h1>
        <span className="text-muted">Welcome back! Here's your financial snapshot.</span>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="Net Worth" value={formatCompactINR(summary.net_worth)} tone={summary.net_worth >= 0 ? 'green' : 'red'} />
        <StatCard label="Total Assets" value={formatCompactINR(summary.total_assets)} tone="green" />
        <StatCard label="Total Liabilities" value={formatCompactINR(summary.total_liabilities)} tone="red" />
        <StatCard label="Loan Burden" value={`${summary.loan_burden_percent}%`} tone={summary.loan_burden_percent > 40 ? 'red' : 'green'} hint="of monthly income" />
      </div>

      <div className="grid grid-3" style={{ marginBottom: 20 }}>
        <StatCard label="Monthly Income" value={formatCompactINR(summary.monthly_income)} tone="green" />
        <StatCard label="Monthly Expenses" value={formatCompactINR(summary.monthly_expenses)} tone="red" />
        <StatCard label="Monthly EMI Total" value={formatCompactINR(summary.monthly_emi_total)} tone="red" />
      </div>

      <div className="grid grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="section-title">Net Worth Trend (last 6 months)</div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => formatCompactINR(v)} tick={{ fontSize: 11 }} width={70} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Line type="monotone" dataKey="net_worth" stroke="#2563eb" strokeWidth={3} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="section-title">Savings vs Mutual Funds</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 8 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Savings</span>
                <strong className="text-green">{formatINR(summary.savings_total)}</strong>
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>MF Invested</span>
                <strong>{formatINR(summary.mf_invested_value)}</strong>
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>MF Current Value</span>
                <strong className={summary.mf_current_value >= summary.mf_invested_value ? 'text-green' : 'text-red'}>
                  {formatINR(summary.mf_current_value)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="section-title">📅 Upcoming EMI / Bill Reminders</div>
          {summary.upcoming_reminders.length === 0 && (
            <p className="empty-state">No upcoming EMIs or bills in the next 10 days. 🎉</p>
          )}
          {summary.upcoming_reminders.map((r, i) => (
            <div key={i} className="list-item">
              <div>
                <div style={{ fontWeight: 700 }}>{r.name}</div>
                <div className="text-muted" style={{ fontSize: '0.8rem' }}>{r.type} · Due {r.due_date}</div>
              </div>
              <strong className="text-red">{formatINR(r.amount)}</strong>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="section-title">💡 Insights & Tips</div>
          {summary.insights.map((tip, i) => (
            <p key={i} style={{ marginBottom: 10 }}>{tip}</p>
          ))}
        </div>
      </div>
    </div>
  )
}
