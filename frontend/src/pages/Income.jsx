import { useEffect, useState } from 'react'
import api from '../utils/api'
import { formatINR } from '../utils/format'
import Modal from '../components/Modal'

const SOURCES = ['salary', 'freelance', 'business', 'rental', 'interest', 'other']

export default function Income() {
  const [items, setItems] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/income/')
      setItems(res.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const remove = async (id) => {
    if (!confirm('Delete this income entry?')) return
    try {
      await api.delete(`/api/income/${id}`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const totalMonthly = items
    .filter((i) => i.is_recurring && i.frequency === 'monthly')
    .reduce((sum, i) => sum + i.amount, 0)

  return (
    <div>
      <div className="topbar">
        <h1>Income</h1>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add Income</button>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <span className="stat-label">Total Recurring Monthly Income</span>
        <div className="stat-value text-green">{formatINR(totalMonthly)}</div>
      </div>

      {error && <p className="error-text">{error}</p>}
      {loading ? (
        <p className="text-muted">Loading…</p>
      ) : items.length === 0 ? (
        <div className="card empty-state">No income entries yet. Tap "+ Add Income" to get started.</div>
      ) : (
        <div className="card">
          <table>
            <thead>
              <tr><th>Source</th><th>Label</th><th>Amount</th><th>Frequency</th><th>Date</th><th></th></tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td style={{ textTransform: 'capitalize' }}>{i.source}</td>
                  <td>{i.label || '—'}</td>
                  <td className="text-green">{formatINR(i.amount)}</td>
                  <td>{i.is_recurring ? i.frequency : 'One-time'}</td>
                  <td>{i.date_received}</td>
                  <td><button className="btn btn-outline btn-sm" onClick={() => remove(i.id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && <IncomeForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load() }} />}
    </div>
  )
}

function IncomeForm({ onClose, onSaved }) {
  const [form, setForm] = useState({
    source: 'salary', label: '', amount: '', is_recurring: true, frequency: 'monthly', date_received: '', notes: '',
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.amount || Number(form.amount) <= 0) {
      setError('Please enter a valid amount greater than ₹0.')
      return
    }
    setSaving(true)
    try {
      await api.post('/api/income/', {
        ...form,
        amount: parseFloat(form.amount),
        date_received: form.date_received || undefined,
        label: form.label || null,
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
    <Modal title="Add Income" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Source</label>
          <select value={form.source} onChange={(e) => set('source', e.target.value)}>
            {SOURCES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Label (optional)</label>
          <input type="text" value={form.label} onChange={(e) => set('label', e.target.value)} placeholder="e.g. Infosys Salary" />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Amount (₹)</label>
            <input type="number" step="0.01" value={form.amount} onChange={(e) => set('amount', e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Date Received</label>
            <input type="date" value={form.date_received} onChange={(e) => set('date_received', e.target.value)} />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Recurring?</label>
            <select value={form.is_recurring ? 'yes' : 'no'} onChange={(e) => set('is_recurring', e.target.value === 'yes')}>
              <option value="yes">Yes, recurring</option>
              <option value="no">No, one-time</option>
            </select>
          </div>
          {form.is_recurring && (
            <div className="form-group">
              <label>Frequency</label>
              <select value={form.frequency} onChange={(e) => set('frequency', e.target.value)}>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          )}
        </div>
        <div className="form-group">
          <label>Notes (optional)</label>
          <textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save Income'}</button>
      </form>
    </Modal>
  )
}
