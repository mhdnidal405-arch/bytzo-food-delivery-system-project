import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useBtz } from '../context/BtzContext'
import { BYTZO_LOGO_IMG } from '../data/bytzoCatalog'
import { getInitials, moneyInr } from '../utils/helpers'

export default function CustomerHeader({ active }) {
  const { user, logout, cartCount, cartSubtotal, showToast } = useBtz()
  const navigate = useNavigate()
  const location = useLocation()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = () => {
    setLoggingOut(true)
    setTimeout(() => {
      logout()
      setLoggingOut(false)
      showToast('Logged out')
      navigate('/')
    }, 600)
  }

  const navLinks = [
    { key: 'restaurants', to: '/', label: 'Restaurants' },
    { key: 'categories', to: '/categories', label: 'Categories' },
    { key: 'checkout', to: '/checkout', label: 'Order & Payment' },
    { key: 'tracking', to: '/order-tracking', label: 'Order Tracking' },
    { key: 'orders', to: '/orders', label: 'My Orders' },
    {
      key: 'owner',
      to: user?.role === 'owner' ? '/owner/dashboard' : '/login#owner',
      label: 'Owner Portal',
    },
    {
      key: 'admin',
      to: user?.role === 'admin' ? '/admin/dashboard' : '/login#admin',
      label: 'Admin',
    },
  ]

  return (
    <>
      <header className="site-header">
        <div className="hbar">
          <Link className="brand" to="/" aria-label="Bytzo home">
            <img src={BYTZO_LOGO_IMG} alt="Bytzo" />
            <span className="pill green">TEST MODE</span>
          </Link>

          <nav className="nav" aria-label="Main navigation">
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

          <div className="hright">
            {user ? (
              <>
                <Link className="userchip" to="/profile" title="Customer profile">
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
                state={{ from: location.pathname }}
              >
                <span className="avatar">G</span>
                <span>Sign in / Register</span>
              </Link>
            )}

            <Link className="cartlink" to="/cart">
              Cart <b>{cartCount}</b>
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
