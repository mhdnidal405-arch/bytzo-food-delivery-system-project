import { useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CustomerHeader from '../../components/CustomerHeader'
import { useBtz } from '../../context/BtzContext'
import { SAVED_ADDRESSES, STATUS_LABELS } from '../../data/initialStore'
import { downloadOrderBill, printOrderBill } from '../../utils/billUtils'
import { ageText, getInitials, moneyInr } from '../../utils/helpers'

const STATUS_TAG_CLASS = {
  new: 'tag',
  prep: 'tag warn',
  way: 'tag warn',
  done: 'tag ok',
  cancel: 'tag bad',
}

export function CustomerOrdersPage() {
  const { user, orders, restaurants, riders, setActiveOrderId, refreshAll } = useBtz()
  const navigate = useNavigate()

  useEffect(() => {
    refreshAll()
  }, [refreshAll])

  const customerOrders = useMemo(() => {
    if (!user || user.role !== 'customer') return orders
    const email = (user.email || '').toLowerCase()
    const name = (user.name || '').toLowerCase()
    const mine = orders.filter(
      (o) =>
        (user.id && o.customerId === user.id) ||
        (email && (o.custEmail || '').toLowerCase() === email) ||
        (name && (o.cust || '').toLowerCase() === name)
    )
    return mine.length > 0 ? mine : orders
  }, [orders, user])

  return (
    <div className="bz-cust-scope">
      <CustomerHeader active="orders" />

      <main className="wrap" style={{ paddingTop: 22 }}>
        <section className="hero">
          <div>
            <h1>My Order History</h1>
            <p>
              Track active deliveries, check past orders, and view payment status across Bytzo
              partner kitchens.
            </p>
          </div>
          <div className="tabs2">
            <Link to="/orders" className="on">
              My Orders ({customerOrders.length})
            </Link>
            <Link to="/profile">Profile</Link>
          </div>
        </section>

        {customerOrders.length === 0 ? (
          <div className="empty">
            <div className="big">🧾</div>
            <h2>No orders yet</h2>
            <p className="mute">Browse restaurants and place your first test order.</p>
            <Link to="/restaurants" className="btn" style={{ marginTop: 14 }}>
              Explore Restaurants
            </Link>
          </div>
        ) : (
          <div className="orderlist">
            {customerOrders.map((o) => (
              <article key={o.id} className="oitem">
                <header>
                  <div>
                    <strong style={{ fontSize: '1.05rem', color: 'var(--pd)' }}>
                      {o.id} — {o.rest}
                    </strong>
                    <div className="mute" style={{ fontSize: '.84rem', marginTop: 2 }}>
                      Ordered {o.placedAt || ageText(o.orderAt) || 'Recently'} • Paid via{' '}
                      {o.methodLabel || o.pay}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className={STATUS_TAG_CLASS[o.status] || 'tag'}>
                      {STATUS_LABELS[o.status] || o.status}
                    </span>
                    <strong style={{ fontSize: '1.05rem' }}>{moneyInr(o.total)}</strong>
                  </div>
                </header>

                <p className="mute" style={{ margin: '6px 0 0' }}>
                  {o.lines || `${o.items} items`}
                </p>

                {o.rider && (
                  <p style={{ margin: '6px 0 0', fontSize: '.86rem' }}>
                    🛵 Delivery partner:{' '}
                    <strong>{riders.find((r) => r.id === o.rider)?.name || o.rider}</strong>
                  </p>
                )}

                {o.cancelReason && (
                  <div className="note" style={{ marginTop: 8 }}>
                    Cancelled: {o.cancelReason}
                    {o.refunded ? ' • Refund issued' : ''}
                  </div>
                )}

                {o.status !== 'cancel' && (() => {
                  const restDoc = restaurants.find(
                    (r) =>
                      r.name.toLowerCase() === String(o.rest || '').toLowerCase() ||
                      (o.lineItems?.[0]?.shopId != null &&
                        String(r.id) === String(o.lineItems[0].shopId))
                  )
                  const kitchenPhone = restDoc?.phone || '+91 495 270 4411'
                  return (
                    <div className="note" style={{ marginTop: 8, background: '#f4eeff', color: '#4a148c' }}>
                      📞 Order Helpline — {o.rest}:{' '}
                      <a href={`tel:${kitchenPhone.replace(/\s+/g, '')}`} style={{ fontWeight: 700 }}>
                        {kitchenPhone}
                      </a>{' '}
                      • Bytzo Support:{' '}
                      <a href="tel:+9118004192980" style={{ fontWeight: 700 }}>
                        +91 1800-419-2980
                      </a>
                    </div>
                  )
                })()}

                <div className="acts">
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      setActiveOrderId(o.id)
                      navigate(`/order-tracking/${encodeURIComponent(o.id)}`)
                    }}
                  >
                    Track Live Status →
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => printOrderBill(o)}
                  >
                    🖨️ Print Bill
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => downloadOrderBill(o)}
                  >
                    ⬇️ Download Bill
                  </button>
                  <Link to="/checkout" className="btn ghost sm">
                    Reorder / New Order
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

export function CustomerProfilePage() {
  const { user, orders, cartCount, logout, showToast } = useBtz()
  const navigate = useNavigate()

  const customerOrders = useMemo(() => {
    if (!user) return []
    const email = (user.email || '').toLowerCase()
    const name = (user.name || '').toLowerCase()
    return orders.filter(
      (o) =>
        (user.id && o.customerId === user.id) ||
        (email && (o.custEmail || '').toLowerCase() === email) ||
        (name && (o.cust || '').toLowerCase() === name)
    )
  }, [orders, user])

  const totalSpent = useMemo(
    () => customerOrders.reduce((s, o) => s + Number(o.total || 0), 0),
    [customerOrders]
  )

  return (
    <div className="bz-cust-scope">
      <CustomerHeader active="orders" />

      <main className="wrap" style={{ paddingTop: 22 }}>
        <section className="hero">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              className="avatar"
              style={{ width: 62, height: 62, fontSize: '1.3rem', flex: 'none' }}
            >
              {getInitials(user?.name || 'Guest')}
            </div>
            <div>
              <h1>{user?.name || 'Guest Customer'}</h1>
              <p>
                {user?.email || 'No email'} {user?.phone ? `• ${user.phone}` : ''}
              </p>
            </div>
          </div>
          <div className="tabs2">
            <Link to="/orders">My Orders</Link>
            <Link to="/profile" className="on">
              Profile
            </Link>
          </div>
        </section>

        <section className="stats">
          <div className="stat">
            <b>{customerOrders.length}</b>
            <span>Orders Placed</span>
          </div>
          <div className="stat">
            <b>{moneyInr(totalSpent)}</b>
            <span>Total Order Value</span>
          </div>
          <div className="stat">
            <b>{cartCount}</b>
            <span>Items Currently in Cart</span>
          </div>
          <div className="stat">
            <b>{(user?.role || 'customer').toUpperCase()}</b>
            <span>Active Session Role</span>
          </div>
        </section>

        <div className="cols">
          <div className="panel">
            <div className="ptitle">
              <span className="ico">👤</span>
              <div>
                <h2>Account Details</h2>
                <small>Signed in via Bytzo Unified Auth</small>
              </div>
            </div>
            <div className="sumline">
              <span className="mute">Full Name</span>
              <strong>{user?.name || 'Guest'}</strong>
            </div>
            <div className="sumline">
              <span className="mute">Email</span>
              <strong>{user?.email || '—'}</strong>
            </div>
            <div className="sumline">
              <span className="mute">Phone</span>
              <strong>{user?.phone || '—'}</strong>
            </div>
            <div className="sumline">
              <span className="mute">Role</span>
              <span className="tag ok">{user?.role || 'customer'}</span>
            </div>

            <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/orders" className="btn">
                View Order History
              </Link>
              <button
                type="button"
                className="btn red"
                onClick={async () => {
                  await logout()
                  showToast('Signed out')
                  navigate('/login')
                }}
              >
                Sign Out
              </button>
            </div>
          </div>

          <div className="panel">
            <div className="ptitle">
              <span className="ico">📍</span>
              <div>
                <h2>Saved Delivery Addresses</h2>
                <small>Used in Bytzo Checkout</small>
              </div>
            </div>
            <div className="addrs" style={{ gridTemplateColumns: '1fr' }}>
              <div className="addr" aria-pressed="true">
                <b>Home</b>
                <small>{SAVED_ADDRESSES.home}</small>
              </div>
              <div className="addr">
                <b>Office</b>
                <small>{SAVED_ADDRESSES.office}</small>
              </div>
            </div>
            <Link to="/checkout" className="btn ghost">
              Go to Checkout →
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
