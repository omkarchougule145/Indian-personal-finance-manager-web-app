import { useEffect, useState } from 'react'
import api from '../utils/api'
import { formatINR } from '../utils/format'
import Modal from '../components/Modal'

export default function LoansDues() {
  const [items, setItems] = useState([])
  const [filter, setFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [scheduleFor, setScheduleFor] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/loans-dues/')
      setItems(res.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const remove = async (id) => {
    if (!confirm('Delete this entry? This cannot be undone.')) return
    try {
      await api.delete(`/api/loans-dues/${id}`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const markPaid = async (item) => {
    try {
      await api.patch(`/api/loans-dues/${item.id}`, { status: 'paid' })
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const filtered = items.filter((i) => filter === 'all' || i.item_type === filter)
  const totalOutstanding = items.reduce((sum, i) => sum + (i.item_type === 'loan' ? (i.outstanding_amount || 0) : (i.status !== 'paid' ? (i.due_amount || 0) : 0)), 0)
  const totalEmi = items.filter((i) => i.item_type === 'loan' && (i.outstanding_amount || 0) > 0).reduce((s, i) => s + (i.emi_amount || 0), 0)

  return (
    <div>
      <div className="topbar">
        <h1>Loans & Dues</h1>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add Loan/Due</button>
      </div>

      <div className="grid grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <span className="stat-label">Total Outstanding</span>
          <div className="stat-value text-red">{formatINR(totalOutstanding)}</div>
        </div>
        <div className="card">
          <span className="stat-label">Total Monthly EMI</span>
          <div className="stat-value text-red">{formatINR(totalEmi)}</div>
        </div>
      </div>

      <div className="tag-row">
        {['all', 'loan', 'due'].map((f) => (
          <button key={f} className={'tag-btn' + (filter === f ? ' active' : '')} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f === 'loan' ? 'Loans' : 'Simple Dues'}
          </button>
        ))}
      </div>

      {error && <p className="error-text">{error}</p>}
      {loading ? <p className="text-muted">Loading…</p> : filtered.length === 0 ? (
        <div className="card empty-state">No {filter === 'all' ? 'loans or dues' : filter + 's'} added yet.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((item) => (
            <div key={item.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{item.name}</div>
                  <div className="text-muted" style={{ fontSize: '0.82rem', textTransform: 'capitalize' }}>
                    {item.category.replace('_', ' ')} · {item.item_type === 'loan' ? 'Loan' : 'Due'}
                  </div>
                </div>
                <span className={`badge ${item.item_type === 'loan' ? (item.outstanding_amount > 0 ? 'badge-red' : 'badge-green') : (item.status === 'paid' ? 'badge-green' : item.status === 'overdue' ? 'badge-red' : 'badge-amber')}`}>
                  {item.item_type === 'loan' ? (item.outstanding_amount > 0 ? 'Active' : 'Closed') : item.status}
                </span>
              </div>

              {item.item_type === 'loan' ? (
                <div className="grid grid-3" style={{ marginTop: 14 }}>
                  <MiniStat label="EMI" value={formatINR(item.emi_amount)} />
                  <MiniStat label="Outstanding" value={formatINR(item.outstanding_amount)} />
                  <MiniStat label="Interest Rate" value={`${item.interest_rate}%`} />
                </div>
              ) : (
                <div className="grid grid-2" style={{ marginTop: 14 }}>
                  <MiniStat label="Amount Due" value={formatINR(item.due_amount)} />
                  <MiniStat label="Due Date" value={item.due_date || '—'} />
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                {item.item_type === 'loan' && (
                  <button className="btn btn-outline btn-sm" onClick={() => setScheduleFor(item)}>View Amortization</button>
                )}
                {item.item_type === 'due' && item.status !== 'paid' && (
                  <button className="btn btn-green btn-sm" onClick={() => markPaid(item)}>Mark Paid</button>
                )}
                <button className="btn btn-outline btn-sm" onClick={() => remove(item.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && <LoanDueForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load() }} />}
      {scheduleFor && <ScheduleModal item={scheduleFor} onClose={() => setScheduleFor(null)} />}
    </div>
  )
}

function MiniStat({ label, value }) {
  return (
    <div>
      <div className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 700 }}>{label}</div>
      <div style={{ fontWeight: 700 }}>{value}</div>
    </div>
  )
}

function LoanDueForm({ onClose, onSaved }) {
  const [form, setForm] = useState({
    item_type: 'loan', category: 'home', name: '', principal: '', interest_rate: '', tenure_months: '',
    start_date: '', due_amount: '', due_date: '', notes: '',
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const loanCategories = ['home', 'car', 'personal', 'education', 'other']
  const dueCategories = ['credit_card', 'bill', 'other']

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const payload = {
        item_type: form.item_type,
        category: form.category,
        name: form.name,
        notes: form.notes || null,
      }
      if (form.item_type === 'loan') {
        if (!form.principal || !form.tenure_months || form.interest_rate === '') {
          throw new Error('Please fill in principal, interest rate, and tenure for the loan.')
        }
        payload.principal = parseFloat(form.principal)
        payload.interest_rate = parseFloat(form.interest_rate)
        payload.tenure_months = parseInt(form.tenure_months)
        payload.start_date = form.start_date || undefined
      } else {
        if (!form.due_amount) throw new Error('Please enter the due amount.')
        payload.due_amount = parseFloat(form.due_amount)
        payload.due_date = form.due_date || undefined
      }
      await api.post('/api/loans-dues/', payload)
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Add Loan or Due" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Type</label>
          <select value={form.item_type} onChange={(e) => set('item_type', e.target.value)}>
            <option value="loan">Loan (home/car/personal/education) — with EMI</option>
            <option value="due">Simple Due (credit card bill, utility bill, etc.)</option>
          </select>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Category</label>
            <select value={form.category} onChange={(e) => set('category', e.target.value)}>
              {(form.item_type === 'loan' ? loanCategories : dueCategories).map((c) => (
                <option key={c} value={c}>{c.replace('_', ' ')}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Name</label>
            <input type="text" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. SBI Home Loan" />
          </div>
        </div>

        {form.item_type === 'loan' ? (
          <>
            <div className="form-row">
              <div className="form-group">
                <label>Principal (₹)</label>
                <input type="number" value={form.principal} onChange={(e) => set('principal', e.target.value)} required />
              </div>
              <div className="form-group">
                <label>Interest Rate (annual %)</label>
                <input type="number" step="0.01" value={form.interest_rate} onChange={(e) => set('interest_rate', e.target.value)} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Tenure (months)</label>
                <input type="number" value={form.tenure_months} onChange={(e) => set('tenure_months', e.target.value)} required />
              </div>
              <div className="form-group">
                <label>Start Date</label>
                <input type="date" value={form.start_date} onChange={(e) => set('start_date', e.target.value)} />
              </div>
            </div>
          </>
        ) : (
          <div className="form-row">
            <div className="form-group">
              <label>Due Amount (₹)</label>
              <input type="number" value={form.due_amount} onChange={(e) => set('due_amount', e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Due Date</label>
              <input type="date" value={form.due_date} onChange={(e) => set('due_date', e.target.value)} />
            </div>
          </div>
        )}

        <div className="form-group">
          <label>Notes (optional)</label>
          <textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </div>

        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </form>
    </Modal>
  )
}

function ScheduleModal({ item, onClose }) {
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get(`/api/loans-dues/${item.id}/amortization`)
      .then((res) => setRows(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [item.id])

  return (
    <Modal title={`Amortization: ${item.name}`} onClose={onClose}>
      {loading && <p className="text-muted">Loading schedule…</p>}
      {error && <p className="error-text">{error}</p>}
      {!loading && !error && (
        <div style={{ maxHeight: 400, overflowY: 'auto' }}>
          <table>
            <thead>
              <tr><th>#</th><th>Date</th><th>EMI</th><th>Principal</th><th>Interest</th><th>Balance</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.month_number}>
                  <td>{r.month_number}</td>
                  <td>{r.payment_date}</td>
                  <td>{formatINR(r.emi)}</td>
                  <td>{formatINR(r.principal_component)}</td>
                  <td>{formatINR(r.interest_component)}</td>
                  <td>{formatINR(r.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
