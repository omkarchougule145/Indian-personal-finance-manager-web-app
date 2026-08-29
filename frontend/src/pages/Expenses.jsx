import { useEffect, useState } from 'react'
import api from '../utils/api'
import { formatINR } from '../utils/format'
import Modal from '../components/Modal'

const CATEGORIES = ['food', 'travel', 'rent', 'utilities', 'shopping', 'health', 'other']

function currentMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function Expenses() {
  const [expenses, setExpenses] = useState([])
  const [budgetVsActual, setBudgetVsActual] = useState([])
  const [showExpenseForm, setShowExpenseForm] = useState(false)
  const [showBudgetForm, setShowBudgetForm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const month = currentMonth()

  const load = async () => {
    setLoading(true)
    try {
      const [e, b] = await Promise.all([
        api.get('/api/expenses/'),
        api.get(`/api/budgets/vs-actual?month=${month}`),
      ])
      setExpenses(e.data)
      setBudgetVsActual(b.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const remove = async (id) => {
    if (!confirm('Delete this expense?')) return
    try {
      await api.delete(`/api/expenses/${id}`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const thisMonthExpenses = expenses.filter((e) => e.expense_date.startsWith(month))
  const totalThisMonth = thisMonthExpenses.reduce((s, e) => s + e.amount, 0)

  return (
    <div>
      <div className="topbar">
        <h1>Expenses & Budget</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={() => setShowBudgetForm(true)}>+ Set Budget</button>
          <button className="btn btn-primary" onClick={() => setShowExpenseForm(true)}>+ Add Expense</button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <span className="stat-label">Total Spent This Month</span>
        <div className="stat-value text-red">{formatINR(totalThisMonth)}</div>
      </div>

      <div className="section-title">Budget vs Actual ({month})</div>
      {budgetVsActual.length === 0 ? (
        <div className="card empty-state" style={{ marginBottom: 20 }}>No budgets set for this month yet.</div>
      ) : (
        <div className="grid grid-2" style={{ marginBottom: 24 }}>
          {budgetVsActual.map((b) => (
            <div key={b.category} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ textTransform: 'capitalize' }}>{b.category}</strong>
                {b.overspent && <span className="badge badge-red">Overspent!</span>}
              </div>
              <div className="progress-bar" style={{ margin: '10px 0' }}>
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(b.percent_used, 100)}%`, background: b.overspent ? 'var(--color-red)' : 'var(--color-primary)' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                <span>{formatINR(b.actual_spent)} spent</span>
                <span className="text-muted">of {formatINR(b.limit_amount)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
      <div className="section-title">Recent Expenses</div>
      {loading ? <p className="text-muted">Loading…</p> : expenses.length === 0 ? (
        <div className="card empty-state">No expenses logged yet.</div>
      ) : (
        <div className="card">
          <table>
            <thead><tr><th>Category</th><th>Amount</th><th>Date</th><th>Notes</th><th></th></tr></thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td style={{ textTransform: 'capitalize' }}>{e.category}</td>
                  <td className="text-red">{formatINR(e.amount)}</td>
                  <td>{e.expense_date}</td>
                  <td>{e.notes || '—'}</td>
                  <td><button className="btn btn-outline btn-sm" onClick={() => remove(e.id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showExpenseForm && (
        <ExpenseForm onClose={() => setShowExpenseForm(false)} onSaved={() => { setShowExpenseForm(false); load() }} />
      )}
      {showBudgetForm && (
        <BudgetForm month={month} onClose={() => setShowBudgetForm(false)} onSaved={() => { setShowBudgetForm(false); load() }} />
      )}
    </div>
  )
}

function ExpenseForm({ onClose, onSaved }) {
  const [form, setForm] = useState({ category: 'food', amount: '', expense_date: '', notes: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.amount || Number(form.amount) <= 0) { setError('Please enter a valid amount.'); return }
    setSaving(true)
    try {
      await api.post('/api/expenses/', { ...form, amount: parseFloat(form.amount), expense_date: form.expense_date || undefined, notes: form.notes || null })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Add Expense" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Category</label>
          <select value={form.category} onChange={(e) => set('category', e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
          </select>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Amount (₹)</label>
            <input type="number" required value={form.amount} onChange={(e) => set('amount', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Date</label>
            <input type="date" value={form.expense_date} onChange={(e) => set('expense_date', e.target.value)} />
          </div>
        </div>
        <div className="form-group">
          <label>Notes</label>
          <input type="text" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save Expense'}</button>
      </form>
    </Modal>
  )
}

function BudgetForm({ month, onClose, onSaved }) {
  const [form, setForm] = useState({ category: 'food', limit_amount: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.limit_amount || Number(form.limit_amount) <= 0) { setError('Please enter a valid budget amount.'); return }
    setSaving(true)
    try {
      await api.post('/api/budgets/', { category: form.category, month, limit_amount: parseFloat(form.limit_amount) })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Set Budget for ${month}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Category</label>
          <select value={form.category} onChange={(e) => set('category', e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Monthly Limit (₹)</label>
          <input type="number" required value={form.limit_amount} onChange={(e) => set('limit_amount', e.target.value)} />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save Budget'}</button>
      </form>
    </Modal>
  )
}
