import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FoodImageUpload from '../../components/FoodImageUpload'
import { LogoutModal, LogoutOverlay, PortalLogo } from '../../components/PortalShared'
import { useBtz } from '../../context/BtzContext'
import { STATUS_LABELS } from '../../data/initialStore'
import { downloadOrderBill, printOrderBill } from '../../utils/billUtils'
import { getInitials, moneyInr } from '../../utils/helpers'

const OWNER_TABS = ['Orders', 'Menu & Stock', 'Payments & Bills', 'Delivery']

const OWNER_TAB_ROUTES = {
  Orders: '/owner/orders',
  'Menu & Stock': '/owner/menu',
  'Payments & Bills': '/owner/reports',
  Delivery: '/owner/delivery',
}

function HeroFx() {
  return (
    <div className="fx" aria-hidden="true">
      <span className="orb o1" />
      <span className="orb o2" />
      <span className="food f1">🍛</span>
      <span className="food f2">🍔</span>
      <span className="food f3">🥗</span>
      <span className="food f4">🍕</span>
      <span className="road" />
      <span className="rider">🛵</span>
    </div>
  )
}

function OwnerBillModal({ billInfo, restName, restaurantMeta, onClose }) {
  if (!billInfo?.order) return null
  const { order, dateStr } = billInfo
  const sub =
    order.subtotal != null
      ? Number(order.subtotal)
      : Math.round((Number(order.total || 0) / 1.05) * 100) / 100
  const gst =
    order.gst != null
      ? Number(order.gst)
      : Math.round((Number(order.total || 0) - sub) * 100) / 100
  const deliveryFee = Number(order.deliveryFee ?? 0)
  const discount = Number(order.discount ?? 0)
  const tip = Number(order.tip ?? 0)

  return (
    <div
      className="bill"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={`Bill ${order.id}`}>
        <h2 style={{ margin: 0 }}>Bytzo</h2>
        <p style={{ margin: '2px 0 12px', color: 'var(--muted)' }}>
          {restName}
          <br />
          Bill {order.id} · {dateStr}
        </p>
        <p>
          <b>{order.cust}</b>
          {order.custPhone ? ` · ${order.custPhone}` : ''}
          <br />
          {order.lines || `${order.items} items`}
          {order.address ? (
            <>
              <br />
              <small style={{ color: 'var(--muted)' }}>{order.address}</small>
            </>
          ) : null}
        </p>
        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '12px 0' }} />
        <p style={{ margin: '6px 0', lineHeight: 1.65 }}>
          Subtotal {moneyInr(sub)}
          {discount > 0 ? (
            <>
              <br />
              Discount −{moneyInr(discount)}
            </>
          ) : null}
          {deliveryFee > 0 ? (
            <>
              <br />
              Delivery Fee {moneyInr(deliveryFee)}
            </>
          ) : null}
          <br />
          GST (5%) {moneyInr(gst)}
          {tip > 0 ? (
            <>
              <br />
              Rider Tip {moneyInr(tip)}
            </>
          ) : null}
        </p>
        <h3>Total {moneyInr(order.total)}</h3>
        <p>Paid via {order.methodLabel || order.pay}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <button
            type="button"
            className="btn sm lime"
            style={{ flex: '1 1 120px' }}
            onClick={() => printOrderBill(order, restaurantMeta)}
          >
            🖨️ Print Bill
          </button>
          <button
            type="button"
            className="btn sm ghost"
            style={{ flex: '1 1 120px' }}
            onClick={() => downloadOrderBill(order, restaurantMeta)}
          >
            ⬇️ Download Bill
          </button>
        </div>
        <button type="button" className="btn" style={{ width: '100%' }} onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}

export default function OwnerDashboard({ initialTab = 'Orders' }) {
  const navigate = useNavigate()
  const {
    user,
    logout,
    restaurants,
    categories,
    pubInventory,
    orders,
    riders,
    stockRequests,
    payoutRequests,
    updateOrderStatus,
    submitStockRequest,
    requestPayout,
    toggleRestaurantOpen,
    showToast,
  } = useBtz()

  const restName = user?.rest || 'Saffron & Sprout Kitchen'
  const tab = OWNER_TABS.includes(initialTab) ? initialTab : 'Orders'
  const [scrolled, setScrolled] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [logoutModalOpen, setLogoutModalOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [billInfo, setBillInfo] = useState(null)

  // Add item form
  const [newName, setNewName] = useState('')
  const [newPrice, setNewPrice] = useState('')
  const [newQty, setNewQty] = useState('')
  const [newCat, setNewCat] = useState('')
  const [newImage, setNewImage] = useState('')
  const [newImgUploading, setNewImgUploading] = useState(false)
  const effectiveNewCat = newCat || categories[0]?.name || 'Biryani'

  // Local qty draft edits for existing inventory cards
  const [qtyDrafts, setQtyDrafts] = useState({})

  const navRef = useRef(null)
  const indRef = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const moveInd = () => {
    const nav = navRef.current
    const ind = indRef.current
    if (!nav || !ind) return
    const activeBtn = nav.querySelector('[aria-current="page"]')
    if (!activeBtn) return
    ind.style.width = `${activeBtn.offsetWidth}px`
    ind.style.height = `${activeBtn.offsetHeight}px`
    ind.style.transform = `translate(${activeBtn.offsetLeft}px,${activeBtn.offsetTop}px)`
    requestAnimationFrame(() => ind.classList.add('ready'))
  }

  useLayoutEffect(() => {
    moveInd()
  }, [tab])

  useEffect(() => {
    window.addEventListener('resize', moveInd)
    if (document.fonts?.ready) document.fonts.ready.then(moveInd)
    return () => window.removeEventListener('resize', moveInd)
  }, [])

  const switchTab = (nextTab) => {
    setNotifOpen(false)
    if (OWNER_TAB_ROUTES[nextTab]) navigate(OWNER_TAB_ROUTES[nextTab])
  }

  const handleConfirmLogout = async () => {
    setLogoutModalOpen(false)
    setLoggingOut(true)
    await logout()
    setLoggingOut(false)
    showToast('You have been logged out.')
    navigate('/login#owner', { replace: true })
  }

  const currentRestaurant = useMemo(
    () => restaurants.find((r) => r.name === restName),
    [restaurants, restName]
  )

  const myOrders = useMemo(
    () => orders.filter((o) => o.rest === restName),
    [orders, restName]
  )

  const newOrders = useMemo(
    () => myOrders.filter((o) => o.status === 'new'),
    [myOrders]
  )

  const myMenuItems = useMemo(
    () => Object.values(pubInventory).filter((i) => i.rest === restName),
    [pubInventory, restName]
  )

  const pendingReqCount = useMemo(
    () =>
      stockRequests.filter((r) => r.rest === restName && r.st === 'pending').length,
    [stockRequests, restName]
  )

  const dueOrders = useMemo(
    () => myOrders.filter((o) => o.status === 'done' && !o.payout),
    [myOrders]
  )

  const dueAmount = useMemo(
    () => dueOrders.reduce((acc, o) => acc + Number(o.total || 0), 0),
    [dueOrders]
  )

  const myPayouts = useMemo(
    () =>
      payoutRequests
        .filter((p) => p.rest === restName)
        .slice()
        .reverse(),
    [payoutRequests, restName]
  )

  const liveMyOrders = useMemo(
    () => myOrders.filter((o) => o.status !== 'cancel'),
    [myOrders]
  )

  const isOrderPaid = (o) => o.pay !== 'Cash on Delivery' || o.status === 'done'

  const receivedSum = useMemo(
    () =>
      liveMyOrders
        .filter(isOrderPaid)
        .reduce((acc, o) => acc + Number(o.total || 0), 0),
    [liveMyOrders]
  )

  const pendingCodSum = useMemo(
    () =>
      liveMyOrders
        .filter((o) => !isOrderPaid(o))
        .reduce((acc, o) => acc + Number(o.total || 0), 0),
    [liveMyOrders]
  )

  const renderRiderBadge = (o) => {
    const r = riders.find((x) => x.id === o.rider || x.order === o.id)
    if (!r) return null
    return (
      <span
        className="tg"
        style={{ background: 'var(--purple-soft)', color: 'var(--purple)' }}
      >
        🛵 {r.name} · {r.phone}
      </span>
    )
  }

  return (
    <div className="bz-portal-scope">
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

      <header className={scrolled ? 'scrolled' : ''}>
        <div className="wrap">
          <div className="bar">
            <Link to="/" style={{ textDecoration: 'none' }} title="Customer Homepage">
              <PortalLogo />
            </Link>
            <span className="tag">OWNER · {restName}</span>

            <nav ref={navRef} id="onav" aria-label="Owner sections">
              <span ref={indRef} className="ind" id="oind" aria-hidden="true" />
              {OWNER_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-current={tab === t ? 'page' : undefined}
                  onClick={() => switchTab(t)}
                >
                  {t}
                </button>
              ))}
            </nav>
          </div>

          <div className="who">
            <Link to="/" className="btn sm ghost" style={{ textDecoration: 'none' }}>
              ← Customer Store
            </Link>
            <span style={{ flex: 1 }} />
            <span className="whobox">
              <span className="avatar">{getInitials(user?.name || 'Owner')}</span>
              {user?.name || 'Owner'} (Signed in)
            </span>

            <div className="nt-tools">
              <button
                className={`bell${newOrders.length > 0 ? ' ring' : ''}`}
                id="obell"
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((o) => !o)}
              >
                <svg viewBox="0 0 24 24">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.7 21a2 2 0 0 1-3.4 0" />
                </svg>
                <b id="obN" hidden={newOrders.length === 0}>
                  {newOrders.length}
                </b>
              </button>

              {notifOpen && (
                <div className="ntp" id="ontp">
                  <div className="ntp-h">
                    <b>New orders</b>
                  </div>
                  <div id="ontl">
                    {newOrders.length === 0 ? (
                      <div className="nt-empty">No new orders</div>
                    ) : (
                      newOrders.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          className="nti"
                          onClick={() => switchTab('Orders')}
                        >
                          <span className="d" />
                          <span>
                            <b>New order {o.id}</b>
                            <small>
                              {o.cust} · {moneyInr(o.total)}
                            </small>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              className="btn sm logout"
              id="apOut"
              type="button"
              aria-haspopup="dialog"
              onClick={() => setLogoutModalOpen(true)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path className="arr" d="M16 17l5-5-5-5M21 12H9" />
              </svg>
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <div id="ap" style={{ margin: '24px 0 48px' }}>
          {tab === 'Orders' && (
            <>
              <div className="hero" style={{ marginBottom: 20 }}>
                <HeroFx />
                <div>
                  <h1>Your kitchen.</h1>
                  <p>
                    New orders arrive here live for {restName}. Accept, cook and mark
                    them ready.
                  </p>
                </div>
              </div>

              <div className="stats">
                <div className="stat on">
                  <div className="dot">🔔</div>
                  <div>
                    <b>{newOrders.length}</b>
                    <span>New orders</span>
                  </div>
                </div>
                <div className="stat">
                  <div className="dot">🍳</div>
                  <div>
                    <b>{myOrders.filter((o) => o.status === 'prep').length}</b>
                    <span>Preparing</span>
                  </div>
                </div>
                <div className="stat done">
                  <div className="dot">₹</div>
                  <div>
                    <b>
                      {moneyInr(
                        liveMyOrders.reduce((acc, o) => acc + Number(o.total || 0), 0)
                      )}
                    </b>
                    <span>Earnings</span>
                  </div>
                </div>
              </div>

              {currentRestaurant && (
                <div className="panel" style={{ marginTop: 20 }}>
                  <div className="row" style={{ marginBottom: 0 }}>
                    {currentRestaurant.image ? (
                      <img
                        className="rimg"
                        src={currentRestaurant.image}
                        alt={currentRestaurant.name}
                      />
                    ) : (
                      <span className="rimg ph0">🏪</span>
                    )}
                    <div className="t">
                      <b>{currentRestaurant.name}</b>
                      <small>{currentRestaurant.meta}</small>
                      {currentRestaurant.note && (
                        <small>{currentRestaurant.note}</small>
                      )}
                    </div>
                    <span
                      className={`tg ${currentRestaurant.open !== false ? '' : 'out'}`}
                    >
                      {currentRestaurant.open !== false ? 'Open' : 'Closed'}
                    </span>
                    <label className="sw">
                      <input
                        type="checkbox"
                        checked={currentRestaurant.open !== false}
                        onChange={() => toggleRestaurantOpen(currentRestaurant.id)}
                        aria-label={`${currentRestaurant.name} open`}
                      />
                      <i />
                    </label>
                  </div>
                </div>
              )}

              <div className="panel" style={{ marginTop: 20 }}>
                <h2 style={{ margin: '0 0 14px' }}>Orders</h2>
                {myOrders.length === 0 ? (
                  <p style={{ color: 'var(--muted)' }}>No orders yet.</p>
                ) : (
                  myOrders.map((o) => (
                    <div key={o.id} className="row">
                      <div className="t">
                        <b>
                          {o.id} · {o.cust}
                        </b>
                        <br />
                        <small>
                          {o.lines || `${o.items} items`} · {moneyInr(o.total)}
                        </small>
                      </div>
                      {renderRiderBadge(o)}
                      <span className={`tg ${o.status === 'new' ? 'low' : ''}`}>
                        {STATUS_LABELS[o.status] || o.status}
                      </span>
                      {o.status === 'new' && (
                        <button
                          type="button"
                          className="btn sm lime"
                          onClick={() => updateOrderStatus(o.id, 'prep')}
                        >
                          Accept
                        </button>
                      )}
                      {o.status === 'prep' && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => updateOrderStatus(o.id, 'done')}
                        >
                          Mark ready
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn sm ghost"
                        onClick={() =>
                          setBillInfo({
                            order: o,
                            dateStr: new Date(o.orderAt || Date.now()).toLocaleDateString('en-IN'),
                          })
                        }
                      >
                        Bill / Print
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === 'Menu & Stock' && (
            <>
              <div className="hero" style={{ marginBottom: 20 }}>
                <HeroFx />
                <div>
                  <h1>Menu &amp; stock</h1>
                  <p>
                    Update quantity or mark a dish out of food. The admin is notified
                    and approves it for the customer home page.
                  </p>
                </div>
              </div>

              <div className="panel">
                <h2 style={{ margin: '0 0 14px' }}>Add new food item</h2>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <input
                    className="in"
                    placeholder="Food name"
                    style={{ flex: '2 1 180px' }}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                  <select
                    className="in"
                    style={{ flex: '1 1 140px' }}
                    value={effectiveNewCat}
                    onChange={(e) => setNewCat(e.target.value)}
                  >
                    {categories.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="in"
                    type="number"
                    min="1"
                    placeholder="Price ₹"
                    style={{ flex: '1 1 100px' }}
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                  />
                  <input
                    className="in"
                    type="number"
                    min="1"
                    placeholder="Quantity"
                    style={{ flex: '1 1 100px' }}
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn lime"
                    disabled={newImgUploading}
                    onClick={() => {
                      const p = Number(newPrice)
                      const q = Number(newQty)
                      if (!newName.trim() || p < 1 || q < 1) {
                        showToast('Enter name, price and quantity')
                        return
                      }
                      submitStockRequest({
                        rest: restName,
                        type: 'add',
                        name: newName.trim(),
                        price: p,
                        qty: q,
                        category: effectiveNewCat,
                        image: newImage,
                      })
                      setNewName('')
                      setNewPrice('')
                      setNewQty('')
                      setNewImage('')
                    }}
                  >
                    {newImgUploading ? 'Uploading image…' : 'Send to admin'}
                  </button>
                </div>
                <div style={{ marginTop: 12 }}>
                  <FoodImageUpload
                    label="Dish image (optional)"
                    value={newImage}
                    onChange={setNewImage}
                    onUploadingChange={setNewImgUploading}
                  />
                </div>
                {pendingReqCount > 0 && (
                  <p style={{ marginTop: 12, color: 'var(--muted)' }}>
                    ⏳ {pendingReqCount} update{pendingReqCount > 1 ? 's' : ''}{' '}
                    waiting for admin approval.
                  </p>
                )}
              </div>

              <div className="panel" style={{ marginTop: 20 }}>
                <h2 style={{ margin: '0 0 14px' }}>Your items</h2>
                {myMenuItems.length === 0 ? (
                  <p style={{ color: 'var(--muted)' }}>
                    No items found for {restName}. Add an item above to publish via
                    Admin.
                  </p>
                ) : (
                  <div className="pl">
                    {myMenuItems.map((i) => {
                      const k = `${i.rest}|${i.name}`
                      const gone = i.out || i.qty <= 0
                      const draftVal =
                        qtyDrafts[k] !== undefined ? qtyDrafts[k] : i.qty
                      return (
                        <div key={k} className={`it${gone ? ' out' : ''}`}>
                          <b>{i.name}</b> <small>{moneyInr(i.price)}</small>
                          <div style={{ margin: '8px 0' }}>
                            {gone ? (
                              <span className="tg out">Sold out</span>
                            ) : i.qty <= 5 ? (
                              <span className="tg low">Only {i.qty} left</span>
                            ) : (
                              <span className="tg">{i.qty} available</span>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <input
                              className="in"
                              type="number"
                              min="0"
                              value={draftVal}
                              onChange={(e) =>
                                setQtyDrafts((prev) => ({
                                  ...prev,
                                  [k]: e.target.value,
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="btn sm"
                              onClick={() => {
                                const q = Number(draftVal)
                                if (Number.isNaN(q) || q < 0) return
                                submitStockRequest({
                                  rest: restName,
                                  type: 'qty',
                                  name: i.name,
                                  qty: q,
                                })
                              }}
                            >
                              Update qty
                            </button>
                          </div>
                          <button
                            type="button"
                            className={`btn sm ${i.out ? 'lime' : 'danger'}`}
                            style={{ marginTop: 8, width: '100%' }}
                            onClick={() =>
                              submitStockRequest({
                                rest: restName,
                                type: i.out ? 'in' : 'out',
                                name: i.name,
                                qty: i.qty || 10,
                              })
                            }
                          >
                            {i.out ? 'Back in stock' : 'Mark out of food'}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'Payments & Bills' && (
            <>
              <div className="hero" style={{ marginBottom: 20 }}>
                <HeroFx />
                <div>
                  <h1>Payments &amp; bills</h1>
                  <p>
                    See what is paid, what is pending, and generate a bill for any
                    order.
                  </p>
                </div>
              </div>

              <div className="panel" style={{ marginBottom: 20 }}>
                <h2 style={{ margin: '0 0 14px' }}>Payout from Bytzo</h2>
                <div className="row">
                  <div className="t">
                    <b>{moneyInr(dueAmount)} pending to be paid to you</b>
                    <br />
                    <small>
                      {dueOrders.length} completed order
                      {dueOrders.length === 1 ? '' : 's'} not yet settled
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn lime"
                    disabled={dueOrders.length === 0}
                    onClick={() => requestPayout(restName)}
                  >
                    Request payment
                  </button>
                </div>

                {myPayouts.map((p) => (
                  <div key={p.id} className="row">
                    <div className="t">
                      <b>{moneyInr(p.amount)}</b> · {p.orders.length} order
                      {p.orders.length === 1 ? '' : 's'}
                      <br />
                      <small>
                        Requested {p.at}
                        {p.paidAt ? ` · Paid ${p.paidAt}` : ''}
                      </small>
                    </div>
                    <span className={`tg ${p.st === 'paid' ? '' : 'low'}`}>
                      {p.st === 'paid' ? 'Paid by admin' : 'Waiting for admin'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="stats">
                <div className="stat done">
                  <div className="dot">✓</div>
                  <div>
                    <b>{moneyInr(receivedSum)}</b>
                    <span>Received</span>
                  </div>
                </div>
                <div className="stat">
                  <div className="dot">⏳</div>
                  <div>
                    <b>{moneyInr(pendingCodSum)}</b>
                    <span>Pending (cash on delivery)</span>
                  </div>
                </div>
              </div>

              <div className="panel" style={{ marginTop: 20 }}>
                <h2 style={{ margin: '0 0 14px' }}>Payments</h2>
                {liveMyOrders.length === 0 ? (
                  <p style={{ color: 'var(--muted)' }}>No orders to bill yet.</p>
                ) : (
                  liveMyOrders.map((o) => {
                    const paid = isOrderPaid(o)
                    return (
                      <div key={o.id} className="row">
                        <div className="t">
                          <b>
                            {o.id} · {o.cust}
                          </b>
                          <br />
                          <small>
                            {o.pay} · {moneyInr(o.total)}
                          </small>
                        </div>
                        <span className={`tg ${paid ? '' : 'low'}`}>
                          {paid ? 'Paid' : 'Pending'}
                        </span>
                        <button
                          type="button"
                          className="btn sm ghost"
                          onClick={() =>
                            setBillInfo({
                              order: o,
                              dateStr: new Date().toLocaleDateString('en-IN'),
                            })
                          }
                        >
                          Generate bill
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </>
          )}

          {tab === 'Delivery' && (
            <>
              <div className="hero" style={{ marginBottom: 20 }}>
                <HeroFx />
                <div>
                  <h1>Delivery partners</h1>
                  <p>
                    Riders assigned by the admin. Check the name and phone when a
                    rider arrives to collect an order.
                  </p>
                </div>
              </div>

              <div className="panel">
                <h2 style={{ margin: '0 0 14px' }}>Riders</h2>
                {riders.map((r) => {
                  const ord = r.order && orders.find((o) => o.id === r.order)
                  return (
                    <div key={r.id} className="row">
                      <span className="avatar">{getInitials(r.name)}</span>
                      <div className="t">
                        <b>{r.name}</b> · {r.id}
                        <br />
                        <small>
                          {r.phone}
                          {ord ? ` · carrying ${ord.id} (${ord.rest})` : ''}
                        </small>
                      </div>
                      <span
                        className={`tg ${
                          r.status === 'available'
                            ? ''
                            : r.status === 'offline'
                            ? 'out'
                            : 'low'
                        }`}
                      >
                        {r.status[0].toUpperCase() + r.status.slice(1)}
                      </span>
                    </div>
                  )
                })}
              </div>

              <div className="panel" style={{ marginTop: 20 }}>
                <h2 style={{ margin: '0 0 14px' }}>Your orders and their riders</h2>
                {myOrders.filter((o) => o.rider).length === 0 ? (
                  <p style={{ color: 'var(--muted)' }}>
                    No rider assigned to your orders yet. The admin assigns one.
                  </p>
                ) : (
                  myOrders
                    .filter((o) => o.rider)
                    .map((o) => (
                      <div key={o.id} className="row">
                        <div className="t">
                          <b>
                            {o.id} · {o.cust}
                          </b>
                        </div>
                        {renderRiderBadge(o)}
                        <span className="tg">
                          {STATUS_LABELS[o.status] || o.status}
                        </span>
                      </div>
                    ))
                )}
              </div>
            </>
          )}
        </div>
      </main>

      <OwnerBillModal
        billInfo={billInfo}
        restName={restName}
        restaurantMeta={currentRestaurant || {}}
        onClose={() => setBillInfo(null)}
      />

      <LogoutModal
        open={logoutModalOpen}
        roleLabel="Owner"
        onStay={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />

      <LogoutOverlay visible={loggingOut} />
    </div>
  )
}
