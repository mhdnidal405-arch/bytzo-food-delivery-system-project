import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { PortalLogo } from '../../components/PortalShared'
import { useBtz } from '../../context/BtzContext'
import '../../styles/adminScoped.css'

const HERO_COPY = {
  customer: {
    a: ['Hungry?'],
    b: ['Dinner’s', 'on', 'its', 'way.'],
    sub: 'Order from your favourite kitchens and follow your rider live, right to your door.',
  },
  owner: {
    a: ['Your', 'kitchen.'],
    b: ['Your', 'numbers.'],
    sub: 'Accept orders, update your menu and watch your earnings grow, all from one place.',
  },
  admin: {
    a: ['Every', 'order.'],
    b: ['One', 'dashboard.'],
    sub: 'Watch kitchens, riders and payments move in real time, from the first tap to the doorstep.',
  },
}

const FORM_COPY = {
  customer: {
    h: 'Welcome back',
    p: 'Sign in to order from your favourite restaurants.',
    u: 'Email or phone',
    ph: 'Email or phone number',
  },
  owner: {
    h: 'Owner sign-in',
    p: 'Sign in to manage your restaurant, menu and incoming orders.',
    u: 'Username',
    ph: 'Enter username',
  },
  admin: {
    h: 'Admin sign-in',
    p: 'Sign in to manage orders, restaurants, menu and delivery partners.',
    u: 'Username',
    ph: 'Enter username',
  },
}

const PROMO_SLIDES = [
  ['🎁', 'Free delivery on your first order', 'New members only', 'FIRST'],
  ['🍛', 'Kerala meals from ₹80', 'Amma Hotel, Heritage and more', 'MEALS'],
  ['🥤', '20% off on shakes and juices', 'Cafes and juice bars near you', 'SHAKE20'],
  ['🛵', 'Hot food in about 25 minutes', 'Live rider tracking on every order', 'LIVE'],
]

function MobileOtpModal({ phone, onResult }) {
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [code, setCode] = useState(() =>
    String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
  )
  const [expiresAt, setExpiresAt] = useState(() => Date.now() + 300000)
  const [tries, setTries] = useState(0)
  const [cooldown, setCooldown] = useState(30)
  const [err, setErr] = useState('')
  const inputRefs = useRef([])

  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const verify = (joinedVal) => {
    const val = joinedVal ?? digits.join('')
    if (val.length < 6) {
      setErr('Enter all 6 digits.')
      return
    }
    if (Date.now() > expiresAt) {
      setErr('Code expired. Tap Resend.')
      return
    }
    if (val === code) {
      onResult(true)
      return
    }
    const nextTries = tries + 1
    setTries(nextTries)
    setDigits(['', '', '', '', '', ''])
    inputRefs.current[0]?.focus()
    if (nextTries >= 5) {
      setCode('')
      setErr('Too many wrong attempts. Tap Resend for a new code.')
    } else {
      setErr(`Wrong code. ${5 - nextTries} tries left.`)
    }
  }

  const resend = () => {
    setCode(String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)))
    setExpiresAt(Date.now() + 300000)
    setTries(0)
    setCooldown(30)
    setErr('A new code has been sent.')
    setDigits(['', '', '', '', '', ''])
    inputRefs.current[0]?.focus()
  }

  return (
    <div
      className="cx-ov"
      style={{ zIndex: 10050 }}
      onKeyDown={(e) => e.key === 'Escape' && onResult(false)}
    >
      <div className="cx-box" role="dialog" aria-modal="true" aria-labelledby="otT">
        <h3 id="otT">Verify your mobile number</h3>
        <p>
          Enter the 6-digit code sent to +91 {phone.slice(0, 2)}xxxxx{phone.slice(-3)}.
        </p>
        <div className="otp">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (inputRefs.current[i] = el)}
              inputMode="numeric"
              maxLength={1}
              autoComplete="one-time-code"
              aria-label={`Digit ${i + 1}`}
              value={d}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(-1)
                const next = [...digits]
                next[i] = v
                setDigits(next)
                if (v && i < 5) inputRefs.current[i + 1]?.focus()
                if (next.every(Boolean)) verify(next.join(''))
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && !digits[i] && i > 0) {
                  inputRefs.current[i - 1]?.focus()
                }
              }}
              onPaste={(e) => {
                const pasted = (e.clipboardData.getData('text') || '')
                  .replace(/\D/g, '')
                  .slice(0, 6)
                if (!pasted) return
                e.preventDefault()
                const next = Array.from({ length: 6 }, (_, idx) => pasted[idx] || '')
                setDigits(next)
                inputRefs.current[Math.min(pasted.length, 5)]?.focus()
                if (pasted.length === 6) verify(pasted)
              }}
            />
          ))}
        </div>
        <p style={{ color: 'var(--bad)', minHeight: 20, margin: 0, fontSize: 14 }} role="alert">
          {err}
        </p>
        <p
          style={{
            background: 'var(--lime-soft)',
            color: '#173300',
            borderRadius: 10,
            padding: '8px 12px',
            fontSize: 13,
            margin: '8px 0',
          }}
        >
          Demo mode: no SMS is sent. Your code is <b>{code}</b>
        </p>
        <div className="cx-acts">
          <button className="btn ghost" type="button" onClick={() => onResult(false)}>
            Cancel
          </button>
          <button className="btn ghost" type="button" disabled={cooldown > 0} onClick={resend}>
            {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend'}
          </button>
          <button className="btn" type="button" onClick={() => verify()}>
            Verify
          </button>
        </div>
      </div>
    </div>
  )
}

function ChannelOtpModal({ email, phone, onResult }) {
  const [channel, setChannel] = useState('phone')
  const [code, setCode] = useState(() => String(100000 + Math.floor(Math.random() * 900000)))
  const [input, setInput] = useState('')
  const [cooldown, setCooldown] = useState(30)
  const [expiresAt, setExpiresAt] = useState(() => Date.now() + 300000)
  const [tries, setTries] = useState(0)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const sendNew = (nextChannel = channel) => {
    setChannel(nextChannel)
    setCode(String(100000 + Math.floor(Math.random() * 900000)))
    setCooldown(30)
    setExpiresAt(Date.now() + 300000)
    setTries(0)
    setInput('')
  }

  const check = () => {
    const v = input.trim()
    if (Date.now() > expiresAt) {
      sendNew()
      setErr('Code expired. A new code was sent.')
      return
    }
    if (v === code) {
      onResult(true)
      return
    }
    const nextTries = tries + 1
    setTries(nextTries)
    if (nextTries >= 5) {
      sendNew()
      setErr('Too many wrong tries. A new code was sent.')
    } else {
      setErr('Wrong code. Please try again.')
    }
  }

  const masked =
    channel === 'phone'
      ? `+91 ${phone.slice(0, 2)}XXXXXX${phone.slice(-2)}`
      : email.replace(/^(.).*(@.*)$/, '$1***$2')

  return (
    <div
      className="bill"
      style={{ zIndex: 10003 }}
      onClick={(e) => e.target === e.currentTarget && onResult(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onResult(false)
        if (e.key === 'Enter') check()
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <h2 style={{ margin: '0 0 6px' }}>Verify your account</h2>
        <p style={{ color: 'var(--muted)', margin: '0 0 14px' }}>
          Choose where to get your 6-digit code.
        </p>
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            className={`btn sm ${channel === 'phone' ? '' : 'ghost'}`}
            type="button"
            style={{ flex: 1 }}
            onClick={() => sendNew('phone')}
          >
            Phone
          </button>
          <button
            className={`btn sm ${channel === 'email' ? '' : 'ghost'}`}
            type="button"
            style={{ flex: 1 }}
            onClick={() => sendNew('email')}
          >
            Email
          </button>
        </div>
        <p style={{ margin: '0 0 10px' }}>
          Code sent to <b>{masked}</b>
        </p>
        <div
          className="tg low"
          style={{
            display: 'block',
            marginBottom: 12,
            padding: 8,
            borderRadius: 12,
            whiteSpace: 'normal',
          }}
        >
          Demo mode: your code is <b style={{ fontSize: 16, letterSpacing: 3 }}>{code}</b>
        </div>
        <input
          className="in"
          inputMode="numeric"
          maxLength={6}
          placeholder="Enter 6-digit code"
          style={{ textAlign: 'center', fontSize: 22, letterSpacing: 6 }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
        />
        <p style={{ color: 'var(--bad)', minHeight: 20, margin: '6px 0' }}>{err}</p>
        <button className="btn" type="button" style={{ width: '100%' }} onClick={check}>
          Verify and create account
        </button>
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button
            className="btn sm ghost"
            type="button"
            style={{ flex: 1 }}
            disabled={cooldown > 0}
            onClick={() => sendNew()}
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
          </button>
          <button
            className="btn sm ghost"
            type="button"
            style={{ flex: 1 }}
            onClick={() => onResult(false)}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AuthPage({ defaultMode = 'login' }) {
  const { user, login, registerCustomer, checkCustomerExists, restaurants } = useBtz()
  const location = useLocation()
  const navigate = useNavigate()

  const initialHashRole = (location.hash || '').slice(1)
  const [role, setRole] = useState(() =>
    ['customer', 'owner', 'admin'].includes(initialHashRole) ? initialHashRole : 'customer'
  )
  const [mode, setMode] = useState(defaultMode === 'register' ? 'register' : 'login')

  // Login fields
  const [lu, setLu] = useState('')
  const [lp, setLp] = useState('')
  const [showPass, setShowPass] = useState(false)

  // Register fields
  const [rn, setRn] = useState('')
  const [re, setRe] = useState('')
  const [rph, setRph] = useState('')
  const [rpw, setRpw] = useState('')
  const [showRegPass, setShowRegPass] = useState(false)

  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [shake, setShake] = useState(false)
  const [fails, setFails] = useState(0)
  const [lockUntil, setLockUntil] = useState(0)

  const [successInfo, setSuccessInfo] = useState(null)
  const [otpStep, setOtpStep] = useState(null) // { step: 1|2, payload }
  const [promoIdx, setPromoIdx] = useState(0)
  const [counts, setCounts] = useState({ orders: 128, eta: 24, riders: 36 })

  // Sync role when hash changes
  useEffect(() => {
    const h = (location.hash || '').slice(1)
    if (['customer', 'owner', 'admin'].includes(h)) {
      setRole(h)
      if (h !== 'customer') setMode('login')
      setErr('')
    }
  }, [location.hash])

  useEffect(() => {
    if (defaultMode === 'register') {
      setRole('customer')
      setMode('register')
    }
  }, [defaultMode])

  // Promo slider auto-advance
  useEffect(() => {
    const id = setInterval(() => setPromoIdx((i) => (i + 1) % PROMO_SLIDES.length), 3500)
    return () => clearInterval(id)
  }, [])

  // Count-up animation on mount
  useEffect(() => {
    const start = performance.now()
    let raf
    const tick = (now) => {
      const p = Math.max(0, Math.min(1, (now - start - 200) / 1100))
      const eased = 1 - Math.pow(1 - p, 3)
      setCounts({
        orders: Math.round(128 * eased),
        eta: Math.round(24 * eased),
        riders: Math.round(36 * eased),
      })
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const triggerError = (msg) => {
    setErr(msg)
    setShake(false)
    requestAnimationFrame(() => setShake(true))
  }

  const switchRole = (nextRole) => {
    setRole(nextRole)
    setMode('login')
    setLu('')
    setLp('')
    setErr('')
  }

  const finishSuccess = (authedUser, kind) => {
    const first = (authedUser.name || '').split(' ')[0] || 'there'
    const title =
      kind === 'register'
        ? 'Account created!'
        : authedUser.role === 'customer'
        ? `Welcome, ${first}!`
        : 'Welcome back!'
    const subtitle =
      authedUser.role === 'admin'
        ? 'Opening your dashboard…'
        : authedUser.role === 'owner'
        ? 'Opening your owner dashboard…'
        : 'Opening Bytzo Restaurants…'

    setSuccessInfo({ title, subtitle })

    setTimeout(() => {
      if (authedUser.role === 'admin') {
        navigate('/admin/dashboard', { replace: true })
      } else if (authedUser.role === 'owner') {
        navigate('/owner/dashboard', { replace: true })
      } else {
        const dest = location.state?.from
        const safeDest =
          dest &&
          dest !== '/' &&
          !dest.startsWith('/login') &&
          !dest.startsWith('/register') &&
          !dest.startsWith('/admin') &&
          !dest.startsWith('/owner')
            ? dest
            : '/restaurants'
        navigate(safeDest, { replace: true })
      }
    }, 1050)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErr('')
    const now = Date.now()

    if (!window.crypto?.subtle) {
      triggerError('Open this page over https or localhost to sign in.')
      return
    }
    if (now < lockUntil) {
      triggerError(`Too many attempts. Try again in ${Math.ceil((lockUntil - now) / 1000)} seconds.`)
      return
    }

    if (mode === 'register') {
      const name = rn.trim().replace(/\s+/g, ' ')
      const email = re.trim().toLowerCase()
      const phone = rph.replace(/\D/g, '').slice(-10)
      const password = rpw

      if (name.length < 2) {
        triggerError('Please enter your full name.')
        return
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        triggerError('Enter a valid email address.')
        return
      }
      if (!/^[6-9]\d{9}$/.test(phone)) {
        triggerError('Enter a valid 10-digit mobile number.')
        return
      }
      if (password.length < 6) {
        triggerError('Password must be at least 6 characters.')
        return
      }

      const duplicateErr = await checkCustomerExists(email, phone)
      if (duplicateErr) {
        triggerError(duplicateErr)
        return
      }

      setOtpStep({ step: 1, payload: { name, email, phone, password } })
      return
    }

    if (!lu.trim() || !lp) {
      triggerError(
        role === 'customer'
          ? 'Enter your email or phone and your password.'
          : 'Enter your username and password.'
      )
      return
    }

    setBusy(true)
    const res = await login(role, lu, lp)
    setBusy(false)

    if (res.ok) {
      setFails(0)
      setLp('')
      finishSuccess(res.user, 'login')
    } else {
      const nextFails = fails + 1
      if (nextFails >= 5) {
        setLockUntil(Date.now() + 30000)
        setFails(0)
        triggerError('Too many attempts. Try again in 30 seconds.')
      } else {
        setFails(nextFails)
        triggerError(res.error)
      }
    }
  }

  const completeRegistration = async (payload) => {
    setBusy(true)
    try {
      const createdUser = await registerCustomer(payload)
      setRn('')
      setRe('')
      setRph('')
      setRpw('')
      finishSuccess(createdUser, 'register')
    } catch (regErr) {
      triggerError(regErr.message || 'Could not create account.')
    } finally {
      setBusy(false)
    }
  }

  const hero = HERO_COPY[role]
  const copy = FORM_COPY[role]
  const isReg = mode === 'register' && role === 'customer'
  const roleIdx = ['customer', 'owner', 'admin'].indexOf(role)
  const restTicker = [...restaurants, ...restaurants].slice(0, 24)

  let delay = 0.1
  const renderWords = (arr, isGreen) =>
    arr.map((w, i) => {
      const d = delay.toFixed(2) + 's'
      delay += 0.1
      return (
        <span key={w + i} style={{ marginRight: '0.2em' }} className="w">
          <b className={isGreen ? 'g' : ''} style={{ '--d': d }}>
            {w}
          </b>
        </span>
      )
    })

  return (
    <div className="bz-portal-scope locked">
      <div className="bgfx" aria-hidden="true">
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />
        <span className="fd">🍔</span>
        <span className="fd">🍕</span>
        <span className="fd">🍜</span>
        <span className="fd">🥗</span>
        <span className="fd">🍩</span>
        <span className="fd">🛵</span>
      </div>

      <div id="login">
        <div className="lbg" aria-hidden="true">
          <i className="b1" />
          <i className="b2" />
          <i className="b3" />
          <div className="lgrid" />
          {[
            ['6%', '6px', '16s', '-2s'],
            ['14%', '4px', '22s', '-9s'],
            ['23%', '8px', '19s', '-5s'],
            ['31%', '5px', '25s', '-13s'],
            ['42%', '4px', '17s', '-7s'],
            ['51%', '7px', '23s', '-1s'],
            ['60%', '5px', '20s', '-11s'],
            ['68%', '8px', '26s', '-4s'],
            ['77%', '4px', '18s', '-15s'],
            ['85%', '6px', '21s', '-8s'],
            ['92%', '5px', '24s', '-3s'],
            ['48%', '3px', '15s', '-12s'],
          ].map(([x, s, t, d], idx) => (
            <span key={idx} className="sp" style={{ '--x': x, '--s': s, '--t': t, '--d': d }} />
          ))}
        </div>

        <div className="lwrap">
          <section className="lhero" aria-hidden="true">
            <Link to="/" style={{ textDecoration: 'none' }}>
              <PortalLogo />
            </Link>
            <h2 className="lh" key={role}>
              {renderWords(hero.a, false)}
              <br />
              {renderWords(hero.b, true)}
            </h2>
            <p className="lsub re" key={role + '-sub'}>
              {hero.sub}
            </p>

            <div className="lroute">
              <svg viewBox="0 0 480 200" fill="none">
                <defs>
                  <linearGradient id="lrg" x1="0" x2="1">
                    <stop offset="0" stopColor="#8b5cf6" />
                    <stop offset="1" stopColor="#84e22b" />
                  </linearGradient>
                </defs>
                <path id="lrp" d="M40 156 C120 20 210 196 290 100 S410 70 440 40" className="lr-base" />
                <path
                  d="M40 156 C120 20 210 196 290 100 S410 70 440 40"
                  pathLength="100"
                  className="lr-draw"
                />
                <g className="lr-n">
                  <circle cx="40" cy="156" r="22" className="lr-ring" />
                  <circle cx="40" cy="156" r="9" fill="#8b5cf6" />
                  <text x="40" y="190" textAnchor="middle">
                    Kitchen
                  </text>
                </g>
                <g className="lr-n n2">
                  <circle cx="440" cy="40" r="22" className="lr-ring" />
                  <circle cx="440" cy="40" r="9" fill="#84e22b" />
                  <text x="440" y="24" textAnchor="middle">
                    Doorstep
                  </text>
                </g>
                <g>
                  <circle r="15" className="lr-halo" />
                  <circle r="7" fill="#fff" />
                  <circle r="3.2" fill="#6d28d9" />
                  <animateMotion dur="6s" repeatCount="indefinite" rotate="0">
                    <mpath href="#lrp" />
                  </animateMotion>
                </g>
              </svg>
            </div>

            <div className="lchips">
              <div className="lchip c1" style={{ display: role === 'customer' ? 'none' : undefined }}>
                <i />
                <span>
                  <b>{counts.orders}</b>
                  <small>Live orders</small>
                </span>
              </div>
              <div className="lchip c2">
                <i />
                <span>
                  <b>
                    <em>{counts.eta}</em> min
                  </b>
                  <small>Avg. delivery</small>
                </span>
              </div>
              <div className="lchip c3">
                <i />
                <span>
                  <b>{counts.riders}</b>
                  <small>Riders online</small>
                </span>
              </div>
            </div>

            {role === 'customer' && (
              <div className="lpromo">
                <div className="lpr-s">
                  {PROMO_SLIDES.map((s, idx) => (
                    <div key={s[3]} className={idx === promoIdx ? 'on' : ''}>
                      <em>{s[0]}</em>
                      <span>
                        <b>{s[1]}</b>
                        <small>{s[2]}</small>
                      </span>
                      <code>{s[3]}</code>
                    </div>
                  ))}
                  <span className="lpr-d">
                    {PROMO_SLIDES.map((s, idx) => (
                      <i key={s[3]} className={idx === promoIdx ? 'on' : ''} />
                    ))}
                  </span>
                </div>
                <div className="lpr-m">
                  <div>
                    {restTicker.length > 0 ? (
                      restTicker.map((r, idx) => (
                        <span key={`${r.name}-${idx}`}>🍽️ {r.name}</span>
                      ))
                    ) : (
                      <>
                        <span>🍽️ Fresh Local Kitchens</span>
                        <span>🍛 Hot Meals</span>
                        <span>🛵 Fast Delivery</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="lpr-st">
                  <div>
                    <em>🍳</em>
                    <b>Order</b>
                    <br />
                    <small>Pick a dish</small>
                  </div>
                  <div>
                    <em>👨‍🍳</em>
                    <b>Cook</b>
                    <br />
                    <small>Fresh kitchen</small>
                  </div>
                  <div>
                    <em>🛵</em>
                    <b>Deliver</b>
                    <br />
                    <small>To your door</small>
                  </div>
                </div>
              </div>
            )}
          </section>

          <form
            className={`lcard${shake ? ' shake' : ''}${successInfo ? ' okk' : ''}`}
            id="lf"
            autoComplete="on"
            noValidate
            onSubmit={handleSubmit}
          >
            <div className="lok" aria-hidden={!successInfo}>
              <svg viewBox="0 0 24 24">
                <circle className="cc" cx="12" cy="12" r="9" />
                <path className="ck" d="M7.5 12.5l3 3 6-6.5" />
              </svg>
              <b>{successInfo?.title || 'Welcome back!'}</b>
              <span>{successInfo?.subtitle || 'Opening your dashboard…'}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div className="lsec">
                <svg viewBox="0 0 24 24">
                  <rect x="4" y="11" width="16" height="10" rx="2" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
                Secure sign-in
              </div>
              <Link
                to={user?.role === 'customer' ? '/restaurants' : '/'}
                style={{
                  color: '#c8f59a',
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: 'none',
                  marginBottom: 22,
                }}
              >
                ← Browse Menu
              </Link>
            </div>

            <PortalLogo />

            <div className="lroles" role="tablist" aria-label="Sign in as" data-r={role} style={{ '--i': roleIdx }}>
              <span className="lpill" />
              <button
                type="button"
                role="tab"
                data-role="customer"
                aria-selected={role === 'customer'}
                onClick={() => switchRole('customer')}
              >
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21a8 8 0 0 1 16 0" />
                </svg>
                Customer
              </button>
              <button
                type="button"
                role="tab"
                data-role="owner"
                aria-selected={role === 'owner'}
                onClick={() => switchRole('owner')}
              >
                <svg viewBox="0 0 24 24">
                  <path d="M4 10l1.5-5h13L20 10" />
                  <path d="M4 10a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" />
                  <path d="M5 12v8h14v-8" />
                </svg>
                Owner
              </button>
              <button
                type="button"
                role="tab"
                data-role="admin"
                aria-selected={role === 'admin'}
                onClick={() => switchRole('admin')}
              >
                <svg viewBox="0 0 24 24">
                  <path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
                Admin
              </button>
            </div>

            <h1 id="lh1">{isReg ? 'Create your account' : copy.h}</h1>
            <p id="lp1">
              {isReg ? 'Join Bytzo to order from local restaurants in minutes.' : copy.p}
            </p>

            {!isReg ? (
              <div className="fgrp swp" id="pLogin">
                <label className="f">
                  <span id="luT">{copy.u}</span>
                  <span className="in">
                    <svg viewBox="0 0 24 24">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 21a8 8 0 0 1 16 0" />
                    </svg>
                    <input
                      type="text"
                      id="lu"
                      autoComplete="username"
                      placeholder={copy.ph}
                      value={lu}
                      onChange={(e) => setLu(e.target.value)}
                    />
                  </span>
                </label>
                <label className="f">
                  <span>Password</span>
                  <span className="in">
                    <svg viewBox="0 0 24 24">
                      <rect x="4" y="11" width="16" height="10" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                    <input
                      type={showPass ? 'text' : 'password'}
                      id="lp"
                      autoComplete="current-password"
                      placeholder="Enter password"
                      value={lp}
                      onChange={(e) => setLp(e.target.value)}
                    />
                  </span>
                </label>
                <label className="chk">
                  <input
                    type="checkbox"
                    checked={showPass}
                    onChange={(e) => setShowPass(e.target.checked)}
                  />
                  Show password
                </label>
              </div>
            ) : (
              <div className="fgrp swp" id="pReg">
                <label className="f">
                  <span>Full name</span>
                  <span className="in">
                    <svg viewBox="0 0 24 24">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 21a8 8 0 0 1 16 0" />
                    </svg>
                    <input
                      type="text"
                      id="rn"
                      autoComplete="name"
                      placeholder="Your full name"
                      value={rn}
                      onChange={(e) => setRn(e.target.value)}
                    />
                  </span>
                </label>
                <label className="f">
                  <span>Email</span>
                  <span className="in">
                    <svg viewBox="0 0 24 24">
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="M3 7l9 6 9-6" />
                    </svg>
                    <input
                      type="email"
                      id="re"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={re}
                      onChange={(e) => setRe(e.target.value)}
                    />
                  </span>
                </label>
                <label className="f">
                  <span>Phone number</span>
                  <span className="in">
                    <svg viewBox="0 0 24 24">
                      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
                    </svg>
                    <input
                      type="tel"
                      id="rph"
                      autoComplete="tel"
                      inputMode="numeric"
                      placeholder="10-digit mobile number"
                      value={rph}
                      onChange={(e) => setRph(e.target.value)}
                    />
                  </span>
                </label>
                <label className="f">
                  <span>Create password</span>
                  <span className="in">
                    <svg viewBox="0 0 24 24">
                      <rect x="4" y="11" width="16" height="10" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                    <input
                      type={showRegPass ? 'text' : 'password'}
                      id="rpw"
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      value={rpw}
                      onChange={(e) => setRpw(e.target.value)}
                    />
                  </span>
                </label>
                <label className="chk">
                  <input
                    type="checkbox"
                    checked={showRegPass}
                    onChange={(e) => setShowRegPass(e.target.checked)}
                  />
                  Show password
                </label>
              </div>
            )}

            <button className={`btn lime${busy ? ' busy' : ''}`} type="submit" id="lbtn" disabled={busy}>
              <span className="lt">{isReg ? 'Create account' : 'Sign in'}</span>
              <svg className="la" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
              <span className="ls" aria-hidden="true" />
            </button>

            <div id="lerr" role="alert">
              {err}
            </div>

            <div className="lswitch" id="lsw">
              {role === 'customer' ? (
                isReg ? (
                  <>
                    Already registered?
                    <button type="button" onClick={() => setMode('login')}>
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    New to Bytzo?
                    <button type="button" onClick={() => setMode('register')}>
                      Create an account
                    </button>
                  </>
                )
              ) : role === 'owner' ? (
                'Restaurant partners are onboarded by the Bytzo team.'
              ) : (
                'Admin access is limited to authorised Bytzo staff.'
              )}
            </div>

            <div className="lhint" id="lhint">
              {role === 'admin' && (
                <>
                  Demo admin: <b>admin</b> / <b>Bytzo@2026</b>
                </>
              )}
              {role === 'owner' && (
                <>
                  Demo owner: <b>owner</b> / <b>Owner@2026</b> (or <b>owner@bytzo.demo</b> / <b>owner123</b>)
                </>
              )}
              {role === 'customer' && (
                <>
                  Demo customer: <b>customer@bytzo.com</b> / <b>Customer@2026</b>
                </>
              )}
            </div>
          </form>
        </div>
      </div>

      {otpStep?.step === 1 && (
        <MobileOtpModal
          phone={otpStep.payload.phone}
          onResult={(ok) => {
            if (!ok) setOtpStep(null)
            else setOtpStep({ step: 2, payload: otpStep.payload })
          }}
        />
      )}

      {otpStep?.step === 2 && (
        <ChannelOtpModal
          email={otpStep.payload.email}
          phone={otpStep.payload.phone}
          onResult={(ok) => {
            const payload = otpStep.payload
            setOtpStep(null)
            if (ok) completeRegistration(payload)
          }}
        />
      )}
    </div>
  )
}
