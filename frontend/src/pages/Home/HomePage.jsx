import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useBtz } from '../../context/BtzContext'
import '../../styles/homepageScoped.css'

const CUSTOMER_REVIEWS = [
  {
    quote:
      '“The Chicken Dum Biryani from Copper Kitchen arrived steaming hot in 22 minutes! Live order tracking showed every step from kitchen prep to our gate.”',
    pill: 'Ordered Chicken Dum Biryani · Copper Kitchen',
    initials: 'AR',
    author: 'Aarav Rao',
    meta: 'Greenview · Verified Customer',
  },
  {
    quote:
      '“Amma Hotel\'s Kerala Sadya tasted just like home. Applying BYTZO20 gave an instant 20% discount and UPI checkout took less than 10 seconds.”',
    pill: 'Ordered Kerala Meals · Amma Hotel',
    initials: 'MN',
    author: 'Meera Nair',
    meta: 'Kozhikode City · Verified Customer',
  },
  {
    quote:
      '“Our late-night office team orders momos and shakes from ChickenStory & Omar Cafe every Friday. Always fresh, well-packed, and super reliable.”',
    pill: 'Ordered Momos & Shakes · ChickenStory',
    initials: 'JT',
    author: 'Joel Thomas',
    meta: 'Tech Hub Plaza · Verified Customer',
  },
]

function HomePage() {
  const navigate = useNavigate()
  const { user, authLoading, restaurants, categories, dataLoading } = useBtz()
  const [searchText, setSearchText] = useState('')
  const scopeRef = useRef(null)
  const trackRef = useRef(null)
  const hoveredRef = useRef(false)
  const offsetRef = useRef(0)

  const goLogin = () => {
    navigate('/login')
  }

  const approvedRestaurants = useMemo(
    () => restaurants.filter((r) => r.approved !== false),
    [restaurants],
  )

  const heroImages = useMemo(() => {
    const catMap = Object.fromEntries(categories.map((c) => [c.name, c.image]))
    const firstFoodImg = approvedRestaurants
      .flatMap((r) => r.items || [])
      .find((i) => i.image)?.image
    const firstRestImg = approvedRestaurants.find((r) => r.image)?.image
    const fallback =
      categories.find((c) => c.image)?.image || firstRestImg || firstFoodImg || ''
    return {
      biryani: catMap['Biryani'] || firstRestImg || fallback,
      pizza: catMap['Pizza'] || firstFoodImg || fallback,
      meals: catMap['Kerala Meals'] || fallback,
      chicken: catMap['Chicken'] || fallback,
      shakes: catMap['Juices & Shakes'] || fallback,
    }
  }, [categories, approvedRestaurants])

  const doubledCategories = useMemo(() => {
    if (categories.length === 0) return []
    return categories.length >= 4 ? [...categories, ...categories] : categories
  }, [categories])

  const top4Kitchens = useMemo(() => {
    const sorted = [...approvedRestaurants].sort((a, b) => {
      const aOpen = a.open !== false ? 1 : 0
      const bOpen = b.open !== false ? 1 : 0
      return bOpen - aOpen
    })
    return sorted.slice(0, 4).map((shop) => {
      const items = shop.items || []
      const prices = items
        .map((i) => Number(i.priceMin ?? i.price ?? 0))
        .filter((p) => p > 0)
      const priceLabel =
        prices.length > 0
          ? prices.length === 1 || Math.min(...prices) === Math.max(...prices)
            ? `₹${Math.min(...prices)}`
            : `₹${Math.min(...prices)}–${Math.max(...prices)}`
          : `${items.length} items`
      return {
        id: shop.id,
        name: shop.name,
        image: shop.image || '',
        open: shop.open !== false,
        rating: '4.9',
        tag: shop.group || 'Partner Kitchen',
        eta: '25–35 min',
        note: shop.description || shop.note || shop.meta || 'Freshly prepared local dishes.',
        price: priceLabel,
      }
    })
  }, [approvedRestaurants])

  useEffect(() => {
    let rafId = 0
    let lastTs = 0
    const SPEED = 34

    const step = (ts) => {
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0
      lastTs = ts
      const track = trackRef.current
      if (
        track &&
        !hoveredRef.current &&
        dt > 0 &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        offsetRef.current -= SPEED * dt
        const hw = track.scrollWidth / 2 || 1
        if (offsetRef.current <= -hw) {
          offsetRef.current += hw
        }
        track.style.transform = `translate3d(${offsetRef.current}px,0,0)`
      }
      rafId = window.requestAnimationFrame(step)
    }

    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  useEffect(() => {
    const root = scopeRef.current
    if (!root) return undefined

    const elements = Array.from(root.querySelectorAll('.reveal'))
    if (typeof window.IntersectionObserver !== 'function') {
      elements.forEach((el) => el.classList.add('in'))
      return undefined
    }

    const io = new window.IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in')
            io.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12 },
    )

    elements.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  if (!authLoading && user?.role === 'customer') {
    return <Navigate to="/restaurants" replace />
  }

  return (
    <div className="bz-home-scope" ref={scopeRef}>
      <section className="hero-stage">
        <span className="hero-ring r1" aria-hidden="true" />
        <span className="hero-ring r2" aria-hidden="true" />

        {heroImages.biryani && (
          <Link
            to="/login"
            className="hero-side-photo left"
            aria-label="Signature Kitchen Dish — Sign in to order"
          >
            <img src={heroImages.biryani} alt="Signature Dish" />
            <div className="side-tag">
              <span>Signature Dishes</span>
              <span>★ 4.9</span>
            </div>
          </Link>
        )}

        {heroImages.pizza && (
          <Link
            to="/login"
            className="hero-side-photo right"
            aria-label="Freshly Prepared — Sign in to order"
          >
            <img src={heroImages.pizza} alt="Freshly Prepared Meal" />
            <div className="side-tag">
              <span>Freshly Made</span>
              <span>25 min</span>
            </div>
          </Link>
        )}

        <div className="hero-inner">
          <Link to="/login" className="hero-eyebrow">
            <span>✦</span> YOUR NEIGHBOURHOOD KITCHENS, DELIVERED FRESH
          </Link>
          <h1 className="hero-title">
            Order food. Explore local kitchens. <span>Bytzo it!</span>
          </h1>
          <p className="hero-sub">
            {approvedRestaurants.length > 0
              ? `Freshly cooked meals from ${approvedRestaurants.length} trusted local restaurant${approvedRestaurants.length === 1 ? '' : 's'} — sign in to explore menus & order fresh.`
              : 'Freshly cooked meals from trusted local restaurants, cafes, and bakeries — sign in to explore menus & order fresh.'}
          </p>

          <div className="hero-search-row">
            <div className="loc-box">
              <span
                style={{ color: '#6a2cd8', fontSize: '1.15rem' }}
                aria-hidden="true"
              >
                📍
              </span>
              <select
                id="locationSelect"
                aria-label="Select delivery location"
                defaultValue="Kozhikode City"
                onChange={goLogin}
              >
                <option value="Kozhikode City">Kozhikode City Center</option>
                <option value="Thamarassery">Thamarassery Town</option>
                <option value="Tech Hub Plaza">Tech Hub Plaza, Floor 5</option>
                <option value="Greenview">42 Lavender Park, Greenview</option>
              </select>
            </div>

            <form
              className="dish-box"
              onSubmit={(e) => {
                e.preventDefault()
                goLogin()
              }}
            >
              <span
                style={{ color: '#776896', fontSize: '1.15rem' }}
                aria-hidden="true"
              >
                🔍
              </span>
              <input
                id="heroSearchInput"
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search for restaurant, biryani, pizza, coffee..."
                aria-label="Search for restaurant or food"
              />
              <button type="submit" id="heroSearchBtn">
                Search
              </button>
            </form>
          </div>

          <div className="hero-cards">
            <button type="button" className="feature-card" onClick={goLogin}>
              <div>
                <h3>FOOD DELIVERY</h3>
                <div className="sub">FROM LOCAL RESTAURANTS</div>
                <span className="offer-pill">UPTO 20% OFF • CODE BYTZO20</span>
              </div>
              <span className="explore-btn">Explore Kitchens →</span>
              {heroImages.meals && (
                <img
                  className="feature-card-img"
                  src={heroImages.meals}
                  alt="Food Delivery"
                />
              )}
            </button>

            <button type="button" className="feature-card" onClick={goLogin}>
              <div>
                <h3>BEST FOOD OPTIONS</h3>
                <div className="sub">
                  {categories.length > 0
                    ? `${categories.length} FRESH CUISINE CATEGORIES`
                    : 'FRESH CUISINE CATEGORIES'}
                </div>
                <span className="offer-pill">MEALS STARTING AT ₹80</span>
              </div>
              <span className="explore-btn">Browse Options →</span>
              {heroImages.chicken && (
                <img
                  className="feature-card-img"
                  src={heroImages.chicken}
                  alt="Best Food Options"
                />
              )}
            </button>

            <button type="button" className="feature-card" onClick={goLogin}>
              <div>
                <h3>EXPRESS TRACKING</h3>
                <div className="sub">LIVE KITCHEN TO DOORSTEP</div>
                <span className="offer-pill">FREE DELIVERY • CODE FREEDEL</span>
              </div>
              <span className="explore-btn">Track Live →</span>
              {heroImages.shakes && (
                <img
                  className="feature-card-img"
                  src={heroImages.shakes}
                  alt="Express Tracking"
                />
              )}
            </button>
          </div>
        </div>
      </section>

      <main className="wrap">
        <section id="best-options" className="reveal">
          <div className="section-head">
            <div>
              <h2>Order our best food options</h2>
              <p>
                Pick your favourite cuisine — sign in as a customer to browse
                dishes and add to cart.
              </p>
            </div>
            <div className="carousel-arrows">
              <button
                type="button"
                className="circle-btn"
                id="catPrev"
                aria-label="Sign in to browse food options"
                onClick={goLogin}
              >
                ‹
              </button>
              <button
                type="button"
                className="circle-btn"
                id="catNext"
                aria-label="Sign in to browse more food options"
                onClick={goLogin}
              >
                ›
              </button>
            </div>
          </div>

          <div
            className="options-viewport"
            onMouseEnter={() => {
              hoveredRef.current = true
            }}
            onMouseLeave={() => {
              hoveredRef.current = false
            }}
          >
            {doubledCategories.length === 0 ? (
              <div
                style={{
                  padding: '28px 20px',
                  textAlign: 'center',
                  background: '#fff',
                  borderRadius: 18,
                  border: '1px dashed rgba(106,44,216,0.22)',
                  color: 'var(--mute)',
                }}
              >
                {dataLoading
                  ? 'Loading categories…'
                  : 'No categories published yet. Categories added in the Admin Dashboard will appear here.'}
              </div>
            ) : (
              <div className="options-track" ref={trackRef}>
                {doubledCategories.map((cat, idx) => (
                  <button
                    type="button"
                    key={`${cat.name}-${idx}`}
                    className="food-opt-card"
                    onClick={goLogin}
                  >
                    <div className="food-opt-img-wrap">
                      {cat.image ? (
                        <img src={cat.image} alt={cat.name} loading="lazy" />
                      ) : (
                        <div
                          style={{
                            width: '100%',
                            height: '100%',
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: '2.4rem',
                            background: 'rgba(106,44,216,0.08)',
                          }}
                        >
                          {cat.emoji || '🍽️'}
                        </div>
                      )}
                    </div>
                    <strong>{cat.name}</strong>
                    <span>Order Now</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section id="top-kitchens" className="reveal">
          <div className="section-head" style={{ marginTop: 28 }}>
            <div>
              <h2>Featured Partner Kitchens</h2>
              <p>
                Tap any kitchen to sign in and unlock its full menu &amp;
                instant ordering.
              </p>
            </div>
            <button
              type="button"
              className="shop-order-btn"
              onClick={goLogin}
              style={{ padding: '10px 18px', fontSize: '0.84rem' }}
            >
              View All Kitchens →
            </button>
          </div>

          {top4Kitchens.length === 0 ? (
            <div
              style={{
                padding: '32px 20px',
                textAlign: 'center',
                background: '#fff',
                borderRadius: 18,
                border: '1px dashed rgba(106,44,216,0.22)',
                color: 'var(--mute)',
              }}
            >
              {dataLoading
                ? 'Loading partner kitchens…'
                : 'No restaurants published yet. Add restaurants in the Admin Dashboard to show them here.'}
            </div>
          ) : (
            <div className="top-kitchens-grid">
              {top4Kitchens.map((shop) => (
                <article
                  key={shop.id}
                  className="shop-card"
                  onClick={goLogin}
                >
                  <div className="shop-thumb">
                    {shop.image ? (
                      <img src={shop.image} alt={shop.name} loading="lazy" />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          minHeight: 168,
                          background: 'linear-gradient(135deg,#6a2cd8,#86e02c)',
                          color: '#fff',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: '2.2rem',
                          fontWeight: 800,
                        }}
                      >
                        {shop.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <span className={`shop-badge ${shop.open ? 'open' : 'closed'}`}>
                      {shop.open ? 'Open' : 'Closed'}
                    </span>
                    <span className="shop-rating">
                      <b>★</b> {shop.rating}
                    </span>
                  </div>
                  <div className="shop-body">
                    <h3>{shop.name}</h3>
                    <div className="shop-meta">
                      {shop.tag} • {shop.eta}
                    </div>
                    <p className="shop-note">{shop.note}</p>
                    <div className="shop-foot">
                      <span>{shop.price}</span>
                      <button
                        type="button"
                        className="shop-order-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          goLogin()
                        }}
                      >
                        Sign in to Order →
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section id="reviews" className="reviews-section reveal">
          <div className="reviews-top">
            <div>
              <h2
                style={{
                  fontSize: '1.7rem',
                  fontWeight: 800,
                  color: 'var(--pd)',
                }}
              >
                Loved by foodies on Bytzo
              </h2>
              <p style={{ color: 'var(--mute)', marginTop: 4 }}>
                Verified reviews from real local food lovers across our partner
                kitchens.
              </p>
            </div>
            <div className="reviews-stats">
              <Link to="/login" className="r-stat">
                <span className="r-stat-ico">★</span>
                <div>
                  <strong>4.9 / 5</strong>
                  <small>Average Rating</small>
                </div>
              </Link>
              <Link to="/login" className="r-stat">
                <span className="r-stat-ico">⚡</span>
                <div>
                  <strong>24 min</strong>
                  <small>Avg Delivery</small>
                </div>
              </Link>
              <Link to="/login" className="r-stat">
                <span className="r-stat-ico">✓</span>
                <div>
                  <strong>12,400+</strong>
                  <small>Orders Delivered</small>
                </div>
              </Link>
            </div>
          </div>

          <div className="reviews-grid">
            {CUSTOMER_REVIEWS.map((review) => (
              <article
                key={review.author}
                className="review-card"
                onClick={goLogin}
              >
                <div>
                  <div className="stars" aria-label="5 out of 5 stars">
                    ★★★★★
                  </div>
                  <p className="review-quote">{review.quote}</p>
                  <span className="review-dish-pill">{review.pill}</span>
                </div>
                <div className="review-author">
                  <span className="r-avatar">{review.initials}</span>
                  <div>
                    <b>{review.author}</b>
                    <small>{review.meta}</small>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <Link to="/login" aria-label="Bytzo Sign In">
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
            <p>
              Fresh local food delivered fast from 33+ trusted neighbourhood
              restaurants, cafes, and bakeries — with live tracking and instant
              GST bills.
            </p>
          </div>

          <div className="footer-col">
            <h4>Explore</h4>
            <ul>
              <li>
                <Link to="/login">Home</Link>
              </li>
              <li>
                <Link to="/login">Customer Portal</Link>
              </li>
              <li>
                <Link to="/login">Food Categories</Link>
              </li>
              <li>
                <Link to="/login">Live Order Tracking</Link>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Popular Cuisines</h4>
            <ul>
              <li>
                <Link to="/login">Biryani &amp; Mandi</Link>
              </li>
              <li>
                <Link to="/login">Kerala Meals</Link>
              </li>
              <li>
                <Link to="/login">Pizza &amp; Burgers</Link>
              </li>
              <li>
                <Link to="/login">Cakes &amp; Shakes</Link>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Bytzo Portals</h4>
            <ul>
              <li>
                <Link to="/login">Customer Sign In</Link>
              </li>
              <li>
                <Link to="/login">Restaurant Owner Portal</Link>
              </li>
              <li>
                <Link to="/login">Admin Operations Desk</Link>
              </li>
              <li>
                <Link to="/login">Customer Reviews</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © 2026 Bytzo Food Delivery System — Purple &amp; Lime Unified Portal
          </span>
          <Link to="/login" className="footer-badge-lime">
            ⚡ Fast Local Delivery • Verified Kitchens
          </Link>
        </div>
      </footer>
    </div>
  )
}

export default HomePage
