export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

export function moneyInr(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export function moneyUsd(val) {
  return `$${Number(val || 0).toFixed(2)}`
}

export function priceRangeText(item) {
  if (!item) return '₹0'
  const min = item.priceMin ?? item.price ?? 0
  const max = item.priceMax ?? min
  return '₹' + min + (max > min ? '–' + max : '') + (item.isEstimate ? '*' : '')
}

export function nowTime() {
  return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

export function fmtDateTime(ms) {
  return ms
    ? new Date(ms).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
}

export function ageText(ms) {
  if (!ms) return ''
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000))
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h}h ${m % 60}m ago` : `${Math.floor(h / 24)} day${h >= 48 ? 's' : ''} ago`
}

export function getInitials(name) {
  return (
    String(name || 'U')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'U'
  )
}

export function payKey(x) {
  const s = String(x || '')
  if (/upi/i.test(s)) return 'UPI'
  if (/card|visa|mastercard/i.test(s)) return 'Cards'
  if (/wallet/i.test(s)) return 'Wallets'
  if (/net/i.test(s)) return 'Net Banking'
  if (/cash|cod/i.test(s)) return 'Cash on Delivery'
  return s || 'Other'
}

let sharedAudioCtx = null
export function playChime(enabled) {
  if (!enabled) return
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    sharedAudioCtx = sharedAudioCtx || new AC()
    if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume()
    ;[880, 1175, 1568].forEach((freq, i) => {
      const osc = sharedAudioCtx.createOscillator()
      const gain = sharedAudioCtx.createGain()
      const t0 = sharedAudioCtx.currentTime + i * 0.16
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0, t0)
      gain.gain.linearRampToValueAtTime(0.22, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5)
      osc.connect(gain)
      gain.connect(sharedAudioCtx.destination)
      osc.start(t0)
      osc.stop(t0 + 0.55)
    })
  } catch {
    // Ignore audio context autoplay blocks
  }
  try {
    if (navigator.vibrate) navigator.vibrate([120, 60, 120])
  } catch {
    // Ignore
  }
}
