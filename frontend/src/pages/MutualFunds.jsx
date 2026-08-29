import { useEffect, useState } from 'react'
import api from '../utils/api'
import { formatINR } from '../utils/format'
import Modal from '../components/Modal'

export default function MutualFunds() {
  const [funds, setFunds] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [investFor, setInvestFor] = useState(null)
  const [updateFor, setUpdateFor] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/mutual-funds/')
      setFunds(res.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const remove = async (id) => {
    if (!confirm('Delete this mutual fund and its transactions?')) return
    try {
      await api.delete(`/api/mutual-funds/${id}`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const totalInvested = funds.reduce((s, f) => s + f.invested_amount, 0)
  const totalCurrent = funds.reduce((s, f) => s + f.current_value, 0)
  const totalGain = totalCurrent - totalInvested
  const totalGainPct = totalInvested ? ((totalGain / totalInvested) * 100).toFixed(2) : 0

  return (
    <div>
      <div className="topbar">
        <h1>Mutual Funds</h1>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add Fund</button>
      </div>

      <div className="grid grid-3" style={{ marginBottom: 20 }}>
        <div className="card">
          <span className="stat-label">Total Invested</span>
          <div className="stat-value">{formatINR(totalInvested)}</div>
        </div>
        <div className="card">
          <span className="stat-label">Current Value</span>
          <div className="stat-value text-green">{formatINR(totalCurrent)}</div>
        </div>
        <div className="card">
          <span className="stat-label">Overall Gain/Loss</span>
          <div className={`stat-value ${totalGain >= 0 ? 'text-green' : 'text-red'}`}>
            {formatINR(totalGain)} ({totalGainPct}%)
          </div>
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}
      {loading ? <p className="text-muted">Loading…</p> : funds.length === 0 ? (
        <div className="card empty-state">No mutual funds added yet.</div>
      ) : (
        <div className="grid grid-2">
          {funds.map((f) => (
            <div key={f.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{f.fund_name}</div>
                  <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                    ID #{f.id} · Folio: {f.folio_number || '—'} · {f.fund_type}
                  </div>
                </div>
                <span className={`badge ${f.gain_loss >= 0 ? 'badge-green' : 'badge-red'}`}>
                  {f.gain_loss_percent}%
                </span>
              </div>
              <div className="grid grid-2" style={{ marginTop: 14 }}>
                <div>
                  <div className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 700 }}>Invested</div>
                  <div style={{ fontWeight: 700 }}>{formatINR(f.invested_amount)}</div>
                </div>
                <div>
                  <div className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 700 }}>Current Value</div>
                  <div style={{ fontWeight: 700 }} className={f.gain_loss >= 0 ? 'text-green' : 'text-red'}>{formatINR(f.current_value)}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                <button className="btn btn-green btn-sm" onClick={() => setInvestFor(f)}>+ Invest</button>
                <button className="btn btn-outline btn-sm" onClick={() => setUpdateFor(f)}>Update Value</button>
                <button className="btn btn-outline btn-sm" onClick={() => remove(f.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && <FundForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load() }} />}
      {investFor && <InvestForm fund={investFor} onClose={() => setInvestFor(null)} onSaved={() => { setInvestFor(null); load() }} />}
      {updateFor && <UpdateValueForm fund={updateFor} onClose={() => setUpdateFor(null)} onSaved={() => { setUpdateFor(null); load() }} />}
    </div>
  )
}

function FundForm({ onClose, onSaved }) {
  const [form, setForm] = useState({ fund_name: '', folio_number: '', fund_type: 'equity', current_value: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api.post('/api/mutual-funds/', { ...form, current_value: parseFloat(form.current_value || 0) })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Add Mutual Fund" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Fund Name</label>
          <input type="text" required value={form.fund_name} onChange={(e) => set('fund_name', e.target.value)} placeholder="e.g. Parag Parikh Flexi Cap" />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Folio Number</label>
            <input type="text" value={form.folio_number} onChange={(e) => set('folio_number', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Fund Type</label>
            <select value={form.fund_type} onChange={(e) => set('fund_type', e.target.value)}>
              <option value="equity">Equity</option>
              <option value="debt">Debt</option>
              <option value="hybrid">Hybrid</option>
              <option value="index">Index</option>
              <option value="elss">ELSS (Tax Saving)</option>
            </select>
          </div>
        </div>
        <div className="form-group">
          <label>Current Market Value (₹, if any)</label>
          <input type="number" value={form.current_value} onChange={(e) => set('current_value', e.target.value)} />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save Fund'}</button>
      </form>
    </Modal>
  )
}

function InvestForm({ fund, onClose, onSaved }) {
  const [form, setForm] = useState({ transaction_type: 'sip', amount: '', units: '', nav: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.amount) { setError('Please enter an amount.'); return }
    setSaving(true)
    try {
      await api.post(`/api/mutual-funds/${fund.id}/transactions`, {
        transaction_type: form.transaction_type,
        amount: parseFloat(form.amount),
        units: form.units ? parseFloat(form.units) : undefined,
        nav: form.nav ? parseFloat(form.nav) : undefined,
      })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Invest in "${fund.fund_name}"`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Type</label>
          <select value={form.transaction_type} onChange={(e) => set('transaction_type', e.target.value)}>
            <option value="sip">SIP</option>
            <option value="lumpsum">Lump Sum</option>
            <option value="redemption">Redemption (withdrawal)</option>
          </select>
        </div>
        <div className="form-group">
          <label>Amount (₹)</label>
          <input type="number" required value={form.amount} onChange={(e) => set('amount', e.target.value)} />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Units (optional)</label>
            <input type="number" step="0.0001" value={form.units} onChange={(e) => set('units', e.target.value)} />
          </div>
          <div className="form-group">
            <label>NAV (optional)</label>
            <input type="number" step="0.01" value={form.nav} onChange={(e) => set('nav', e.target.value)} />
          </div>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-green btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save Transaction'}</button>
      </form>
    </Modal>
  )
}

function UpdateValueForm({ fund, onClose, onSaved }) {
  const [value, setValue] = useState(fund.current_value)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api.patch(`/api/mutual-funds/${fund.id}`, { current_value: parseFloat(value) })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Update Current Value: ${fund.fund_name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Current Market Value (₹)</label>
          <input type="number" required value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <p className="text-muted" style={{ fontSize: '0.82rem' }}>Update this periodically by checking your fund's latest NAV × units on your AMC app or CAMS/KFintech statement.</p>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Saving…' : 'Update'}</button>
      </form>
    </Modal>
  )
}
