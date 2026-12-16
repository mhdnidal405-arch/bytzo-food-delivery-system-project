import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useBtz } from '../context/BtzContext'
import { getInitials, moneyInr } from '../utils/helpers'

export default function CustomerHeader({ active }) {
  const { user, logout, cartCount, cartSubtotal, showToast } = useBtz()
  const navigate = useNavigate()
  const location = useLocation()
  const [loggingOut, setLoggingOut] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const navRef = useRef(null)
  const indRef = useRef(null)

  const handleLogout = async () => {
    setLoggingOut(true)
    await logout()
    setLoggingOut(false)
    showToast('Logged out')
    navigate('/')
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    const q = searchQuery.trim()
    navigate(q ? `/categories?q=${encodeURIComponent(q)}` : '/categories')
  }

  const navLinks = [
    { key: 'restaurants', to: '/restaurants', label: 'Restaurants' },
    { key: 'categories', to: '/categories', label: 'Categories' },
    { key: 'checkout', to: '/checkout', label: 'Order & Payment' },
    { key: 'tracking', to: '/order-tracking', label: 'Order Tracking' },
    { key: 'orders', to: '/orders', label: 'My Orders' },
  ]

  useLayoutEffect(() => {
    const nav = navRef.current
    const ind = indRef.current
    if (!nav || !ind) return

    const placeIndicator = (animate) => {
      const activeEl = nav.querySelector('.active')
      if (!activeEl) {
        ind.style.opacity = '0'
        return
      }

      const target = {
        x: activeEl.offsetLeft,
        y: activeEl.offsetTop,
        w: activeEl.offsetWidth,
        h: activeEl.offsetHeight,
      }

      const prev = typeof window !== 'undefined' ? window.__btzNavRect : null
      nav.classList.add('has-ind')
      ind.style.opacity = '1'

      if (animate && prev) {
        ind.classList.remove('ready')
        ind.style.width = `${prev.w}px`
        ind.style.height = `${prev.h}px`
        ind.style.transform = `translate3d(${prev.x}px, ${prev.y}px, 0)`
        void ind.offsetWidth
        ind.classList.add('ready')
      } else {
        ind.classList.remove('ready')
      }

      ind.style.width = `${target.w}px`
      ind.style.height = `${target.h}px`
      ind.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`

      if (typeof window !== 'undefined') {
        window.__btzNavRect = target
      }
    }

    placeIndicator(true)
    const onResize = () => placeIndicator(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [active, location.pathname])

  return (
    <>
      <header className="site-header">
        <div className="hbar">
          <div className="hbar-top">
            <div className="brand-group">
              <Link className="brand" to="/restaurants" aria-label="Bytzo home">
                <span className="bytzo-logo-badge">
                  <svg
                    className="bytzo-logo-svg"
                    viewBox="0 0 210 68"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    role="img"
                    aria-label="bytzo logo"
                  >
                    <path
                      d="M16 10C16 7.79 17.79 6 20 6C22.21 6 24 7.79 24 10V26.2C26.9 23.6 30.7 22 35 22C44.39 22 52 29.61 52 39C52 48.39 44.39 56 35 56C25.61 56 16 49.4 16 39V10Z"
                      fill="#FFFFFF"
                    />
                    <circle cx="34.5" cy="39" r="10.2" fill="#14111D" />
                    <ellipse cx="35.5" cy="39" rx="5.2" ry="3.2" fill="#7B2CBF" />
                    <path d="M29.8 39L26.5 36.4V41.6L29.8 39Z" fill="#7B2CBF" />
                    <rect x="61" y="21" width="4.4" height="14" rx="2.2" fill="#FFFFFF" />
                    <rect x="68.3" y="21" width="4.4" height="14" rx="2.2" fill="#FFFFFF" />
                    <rect x="75.6" y="21" width="4.4" height="14" rx="2.2" fill="#FFFFFF" />
                    <path
                      d="M61 32C61 37.8 65.2 42 70.5 42C75.8 42 80 37.8 80 32V34C80 39.2 76.2 43.3 73.2 44.5V60C73.2 61.9 71.9 63.2 70.5 63.2C69.1 63.2 67.8 61.9 67.8 60V44.5C64.8 43.3 61 39.2 61 34V32Z"
                      fill="#FFFFFF"
                    />
                    <path
                      d="M94 12C94 9.79 95.79 8 98 8C100.21 8 102 9.79 102 12V22H108C110.21 22 112 23.79 112 26C112 28.21 110.21 30 108 30H102V43.5C102 46.6 103.8 48 106.8 48H108.5C110.71 48 112.5 49.79 112.5 52C112.5 54.21 110.71 56 108.5 56H105.5C98.2 56 94 51.6 94 44.2V12Z"
                      fill="#FFFFFF"
                    />
                    <path
                      d="M121 25C121 22.79 122.79 21 125 21H145C147.8 21 149.4 24.1 147.8 26.4L132.4 48H145.5C147.71 48 149.5 49.79 149.5 52C149.5 54.21 147.71 56 145.5 56H124.5C121.6 56 120 52.8 121.7 50.5L137.1 29H125C122.79 29 121 27.21 121 25Z"
                      fill="#8EE02E"
                    />
                    <path
                      fillRule="evenodd"
                      clipRule="evenodd"
                      d="M174 20C163.5 20 155 28.5 155 39C155 49.5 163.5 58 174 58C184.5 58 193 49.5 193 39C193 35.8 192.2 32.8 190.8 30.2C189.2 31.3 187.1 31.3 185.5 30.1C183.7 28.7 183.4 26.1 184.7 24.2C181.7 21.6 178 20 174 20ZM174 29C168.48 29 164 33.48 164 39C164 44.52 168.48 49 174 49C179.52 49 184 44.52 184 39C184 33.48 179.52 29 174 29Z"
                      fill="#7B2CBF"
                    />
                    <circle cx="174" cy="39" r="9" fill="#FAF6E8" />
                  </svg>
                </span>
              </Link>
            </div>

            <nav className="nav" ref={navRef} aria-label="Main navigation">
              <span className="nav-ind" ref={indRef} aria-hidden="true" />
              {navLinks.map((n) => (
                <Link
                  key={n.key}
                  to={n.to}
                  className={active === n.key ? 'active' : ''}
                >
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="hright">
            {user ? (
              <>
                <Link
                  className="userchip"
                  to={
                    user.role === 'admin'
                      ? '/admin/dashboard'
                      : user.role === 'owner'
                      ? '/owner/dashboard'
                      : '/profile'
                  }
                  title="Profile"
                >
                  <span className="avatar">{getInitials(user.name)}</span>
                  <span>
                    {user.name} ({user.role})
                  </span>
                </Link>
                <button
                  type="button"
                  className="linkbtn"
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  {loggingOut ? 'Signing out…' : 'Log out'}
                </button>
              </>
            ) : (
              <Link
                className="userchip"
                to="/login"
                state={{ from: location.pathname + location.search }}
              >
                <span className="avatar">G</span>
                <span>Sign in / Register</span>
              </Link>
            )}

            <form className="header-search" role="search" onSubmit={handleSearchSubmit}>
              <svg
                className="header-search-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="search"
                className="header-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search restaurants or dishes..."
                aria-label="Search restaurants or dishes"
              />
              <button type="submit" className="header-search-btn">
                Search
              </button>
            </form>

            <Link className="cartlink" to="/cart">
              <span>Cart</span>
              <b>{cartCount}</b>
            </Link>
          </div>
        </div>
      </header>

      {cartCount > 0 && active !== 'checkout' && (
        <div id="cartbar" role="region" aria-label="Cart summary">
          <span>
            <b>
              {cartCount} item{cartCount === 1 ? '' : 's'}
            </b>{' '}
            • Subtotal {moneyInr(cartSubtotal)}
          </span>
          <Link to="/checkout">Checkout →</Link>
        </div>
      )}
    </>
  )
}
