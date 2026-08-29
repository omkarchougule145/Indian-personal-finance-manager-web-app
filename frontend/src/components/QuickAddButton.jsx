import { useState } from 'react'
import api from '../utils/api'
import Modal from './Modal'

const OPTIONS = [
  { key: 'income', label: '💰 Add Income' },
  { key: 'loan', label: '🏦 Add Loan/Due' },
  { key: 'saving', label: '🎯 Add to Savings' },
  { key: 'mf', label: '📈 Add MF Investment' },
  { key: 'expense', label: '🧾 Add Expense' },
]

export default function QuickAddButton({ onSaved }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeForm, setActiveForm] = useState(null)

  const openForm = (key) => {
    setMenuOpen(false)
    setActiveForm(key)
  }

  return (
    <>
      {menuOpen && (
        <div className="fab-menu">
          {OPTIONS.map((o) => (
            <button key={o.key} onClick={() => openForm(o.key)}>{o.label}</button>
          ))}
        </div>
      )}
      <button className="fab" onClick={() => setMenuOpen((v) => !v)} aria-label="Quick add">
        {menuOpen ? '✕' : '+'}
      </button>

      {activeForm && (
        <QuickForm
          type={activeForm}
          onClose={() => setActiveForm(null)}
          onSaved={() => {
            setActiveForm(null)
            onSaved && onSaved()
          }}
        />
      )}
    </>
  )
}

function QuickForm({ type, onClose, onSaved }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [fields, setFields] = useState({})

  const set = (k, v) => setFields((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      if (type === 'income') {
        await api.post('/api/income/', {
          source: fields.source || 'salary',
          label: fields.label || null,
          amount: parseFloat(fields.amount),
          is_recurring: true,
          frequency: 'monthly',
        })
      } else if (type === 'loan') {
        await api.post('/api/loans-dues/', {
          item_type: fields.item_type || 'due',
          category: fields.category || 'other',
          name: fields.name,
          due_amount: fields.item_type !== 'loan' ? parseFloat(fields.amount) : undefined,
          due_date: fields.item_type !== 'loan' ? fields.date : undefined,
          principal: fields.item_type === 'loan' ? parseFloat(fields.amount) : undefined,
          interest_rate: fields.item_type === 'loan' ? parseFloat(fields.rate || 0) : undefined,
          tenure_months: fields.item_type === 'loan' ? parseInt(fields.tenure || 0) : undefined,
        })
      } else if (type === 'saving') {
        if (!fields.goal_id) throw new Error('Please select a savings goal (create one on the Savings page first).')
        await api.post(`/api/savings/${fields.goal_id}/transactions`, {
          amount: parseFloat(fields.amount),
        })
      } else if (type === 'mf') {
        if (!fields.fund_id) throw new Error('Please select a fund (create one on the Mutual Funds page first).')
        await api.post(`/api/mutual-funds/${fields.fund_id}/transactions`, {
          transaction_type: 'sip',
          amount: parseFloat(fields.amount),
        })
      } else if (type === 'expense') {
        await api.post('/api/expenses/', {
          category: fields.category || 'other',
          amount: parseFloat(fields.amount),
        })
      }
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={titleFor(type)} onClose={onClose}>
      <form onSubmit={submit}>
        {type === 'income' && (
          <>
            <div className="form-group">
              <label>Source</label>
              <select value={fields.source || 'salary'} onChange={(e) => set('source', e.target.value)}>
                <option value="salary">Salary</option>
                <option value="freelance">Freelance</option>
                <option value="business">Business</option>
                <option value="rental">Rental</option>
                <option value="interest">Interest</option>
                <option value="other">Other</option>
              </select>
            </div>
          </>
        )}
        {type === 'loan' && (
          <>
            <div className="form-group">
              <label>Type</label>
              <select value={fields.item_type || 'due'} onChange={(e) => set('item_type', e.target.value)}>
                <option value="due">Simple Due (bill/credit card)</option>
                <option value="loan">Loan (with EMI)</option>
              </select>
            </div>
            <div className="form-group">
              <label>Name</label>
              <input type="text" required value={fields.name || ''} onChange={(e) => set('name', e.target.value)} placeholder="e.g. HDFC Credit Card" />
            </div>
            {fields.item_type === 'loan' && (
              <div className="form-row">
                <div className="form-group">
                  <label>Interest Rate % (annual)</label>
                  <input type="number" step="0.01" value={fields.rate || ''} onChange={(e) => set('rate', e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Tenure (months)</label>
                  <input type="number" value={fields.tenure || ''} onChange={(e) => set('tenure', e.target.value)} />
                </div>
              </div>
            )}
            {fields.item_type !== 'loan' && (
              <div className="form-group">
                <label>Due Date</label>
                <input type="date" value={fields.date || ''} onChange={(e) => set('date', e.target.value)} />
              </div>
            )}
          </>
        )}
        {type === 'saving' && (
          <div className="form-group">
            <label>Goal ID (see Savings page)</label>
            <input type="number" required value={fields.goal_id || ''} onChange={(e) => set('goal_id', e.target.value)} />
          </div>
        )}
        {type === 'mf' && (
          <div className="form-group">
            <label>Fund ID (see Mutual Funds page)</label>
            <input type="number" required value={fields.fund_id || ''} onChange={(e) => set('fund_id', e.target.value)} />
          </div>
        )}
        {type === 'expense' && (
          <div className="form-group">
            <label>Category</label>
            <select value={fields.category || 'food'} onChange={(e) => set('category', e.target.value)}>
              <option value="food">Food</option>
              <option value="travel">Travel</option>
              <option value="rent">Rent</option>
              <option value="utilities">Utilities</option>
              <option value="shopping">Shopping</option>
              <option value="health">Health</option>
              <option value="other">Other</option>
            </select>
          </div>
        )}

        <div className="form-group">
          <label>Amount (₹)</label>
          <input type="number" step="0.01" required value={fields.amount || ''} onChange={(e) => set('amount', e.target.value)} />
        </div>

        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>
    </Modal>
  )
}

function titleFor(type) {
  return {
    income: 'Quick Add: Income',
    loan: 'Quick Add: Loan/Due',
    saving: 'Quick Add: Savings Deposit',
    mf: 'Quick Add: MF Investment',
    expense: 'Quick Add: Expense',
  }[type]
}
