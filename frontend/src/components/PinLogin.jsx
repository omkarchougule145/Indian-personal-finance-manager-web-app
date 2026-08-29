import { useEffect, useState } from 'react'
import api from '../utils/api'

export default function PinLogin({ onSuccess }) {
  const [isSetup, setIsSetup] = useState(null)
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [stage, setStage] = useState('enter') // enter | confirm
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api.get('/api/auth/status').then((res) => setIsSetup(res.data.is_setup)).catch(() => setIsSetup(false))
  }, [])

  const maxLen = 4

  const press = (digit) => {
    setError('')
    if (stage === 'enter') {
      if (pin.length < maxLen) setPin(pin + digit)
    } else {
      if (confirmPin.length < maxLen) setConfirmPin(confirmPin + digit)
    }
  }

  const backspace = () => {
    if (stage === 'enter') setPin(pin.slice(0, -1))
    else setConfirmPin(confirmPin.slice(0, -1))
  }

  useEffect(() => {
    const submitIfReady = async () => {
      if (isSetup && pin.length === maxLen) {
        setLoading(true)
        try {
          await api.post('/api/auth/login', { pin })
          onSuccess()
        } catch (err) {
          setError(err.message)
          setPin('')
        } finally {
          setLoading(false)
        }
      } else if (!isSetup) {
        if (stage === 'enter' && pin.length === maxLen) {
          setStage('confirm')
        } else if (stage === 'confirm' && confirmPin.length === maxLen) {
          if (confirmPin !== pin) {
            setError('PINs did not match. Please try again.')
            setPin('')
            setConfirmPin('')
            setStage('enter')
            return
          }
          setLoading(true)
          try {
            await api.post('/api/auth/setup', { pin })
            await api.post('/api/auth/login', { pin })
            onSuccess()
          } catch (err) {
            setError(err.message)
          } finally {
            setLoading(false)
          }
        }
      }
    }
    submitIfReady()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, confirmPin])

  if (isSetup === null) return null

  const currentValue = stage === 'enter' ? pin : confirmPin
  const heading = !isSetup
    ? (stage === 'enter' ? 'Create a 4-digit PIN' : 'Confirm your PIN')
    : 'Enter your PIN'

  return (
    <div className="login-wrapper">
      <div className="login-card card">
        <h1>💸 My Finance</h1>
        <p className="text-muted">{heading}</p>
        <div className="pin-dots">
          {Array.from({ length: maxLen }).map((_, i) => (
            <span key={i} className={'pin-dot' + (i < currentValue.length ? ' filled' : '')} />
          ))}
        </div>
        {error && <p className="error-text">{error}</p>}
        {loading && <p className="text-muted">Please wait…</p>}
        <div className="keypad">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <button key={n} type="button" onClick={() => press(String(n))}>{n}</button>
          ))}
          <button type="button" onClick={backspace}>⌫</button>
          <button type="button" onClick={() => press('0')}>0</button>
          <span />
        </div>
        {!isSetup && (
          <p className="text-muted" style={{ marginTop: 16, fontSize: '0.8rem' }}>
            This PIN protects your data on this device only. There's no cloud account — don't forget it!
          </p>
        )}
      </div>
    </div>
  )
}
