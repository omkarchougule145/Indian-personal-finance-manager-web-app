import { useEffect, useState } from 'react'
import api from '../utils/api'
import { formatINR } from '../utils/format'
import Modal from '../components/Modal'

export default function Savings() {
  const [goals, setGoals] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [depositFor, setDepositFor] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/savings/')
      setGoals(res.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const remove = async (id) => {
    if (!confirm('Delete this savings goal?')) return
    try {
      await api.delete(`/api/savings/${id}`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const totalSaved = goals.reduce((s, g) => s + g.current_amount, 0)

  return (
    <div>
      <div className="topbar">
        <h1>Savings Goals</h1>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add Goal</button>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <span className="stat-label">Total Saved Across All Goals</span>
        <div className="stat-value text-green">{formatINR(totalSaved)}</div>
      </div>

      {error && <p className="error-text">{error}</p>}
      {loading ? <p className="text-muted">Loading…</p> : goals.length === 0 ? (
        <div className="card empty-state">No savings goals yet. Add one to start tracking progress!</div>
      ) : (
        <div className="grid grid-2">
          {goals.map((g) => (
            <div key={g.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{g.name}</div>
                  <div className="text-muted" style={{ fontSize: '0.8rem' }}>ID #{g.id} · {g.category} {g.target_date ? `· Target ${g.target_date}` : ''}</div>
                </div>
                <span className="badge badge-green">{g.progress_percent}%</span>
              </div>
              <div className="progress-bar" style={{ margin: '12px 0' }}>
                <div className="progress-fill" style={{ width: `${g.progress_percent}%` }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span className="text-green">{formatINR(g.current_amount)}</span>
                <span className="text-muted">of {formatINR(g.target_amount)}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button className="btn btn-green btn-sm" onClick={() => setDepositFor(g)}>+ Deposit</button>
                <button className="btn btn-outline btn-sm" onClick={() => remove(g.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && <GoalForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load() }} />}
      {depositFor && <DepositForm goal={depositFor} onClose={() => setDepositFor(null)} onSaved={() => { setDepositFor(null); load() }} />}
    </div>
  )
}

function GoalForm({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', target_amount: '', current_amount: '', target_date: '', category: 'general', notes: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.target_amount || Number(form.target_amount) <= 0) {
      setError('Please enter a target amount greater than ₹0.')
      return
    }
    setSaving(true)
    try {
      await api.post('/api/savings/', {
        ...form,
        target_amount: parseFloat(form.target_amount),
        current_amount: parseFloat(form.current_amount || 0),
        target_date: form.target_date || undefined,
        notes: form.notes || null,
      })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Add Savings Goal" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Goal Name</label>
          <input type="text" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Emergency Fund" />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Target Amount (₹)</label>
            <input type="number" required value={form.target_amount} onChange={(e) => set('target_amount', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Already Saved (₹)</label>
            <input type="number" value={form.current_amount} onChange={(e) => set('current_amount', e.target.value)} />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Category</label>
            <select value={form.category} onChange={(e) => set('category', e.target.value)}>
              <option value="emergency">Emergency</option>
              <option value="travel">Travel</option>
              <option value="house">House</option>
              <option value="education">Education</option>
              <option value="general">General</option>
            </select>
          </div>
          <div className="form-group">
            <label>Target Date (optional)</label>
            <input type="date" value={form.target_date} onChange={(e) => set('target_date', e.target.value)} />
          </div>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save Goal'}</button>
      </form>
    </Modal>
  )
}

function DepositForm({ goal, onClose, onSaved }) {
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!amount) { setError('Please enter an amount.'); return }
    setSaving(true)
    try {
      await api.post(`/api/savings/${goal.id}/transactions`, { amount: parseFloat(amount) })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Deposit to "${goal.name}"`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Amount (₹) — use a negative number to withdraw</label>
          <input type="number" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-green btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save Transaction'}</button>
      </form>
    </Modal>
  )
}
