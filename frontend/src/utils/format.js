// Indian-style currency formatting helpers (lakh / crore grouping).

/** Format a number as ₹ with Indian digit grouping, e.g. 1234567 -> ₹12,34,567 */
export function formatINR(amount, opts = {}) {
  const { decimals = 0 } = opts
  if (amount === null || amount === undefined || isNaN(amount)) amount = 0
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  return formatter.format(amount)
}

/** Short form for big numbers on dashboard cards, e.g. 1234567 -> ₹12.35 L */
export function formatCompactINR(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) amount = 0
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`
  if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)} K`
  return `${sign}₹${abs.toFixed(0)}`
}

/** Convert a Date/date-string to YYYY-MM-DD for <input type="date"> fields */
export function toDateInputValue(date) {
  const d = date ? new Date(date) : new Date()
  return d.toISOString().split('T')[0]
}
