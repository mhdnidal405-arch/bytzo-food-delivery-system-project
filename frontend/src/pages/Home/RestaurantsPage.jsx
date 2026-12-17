import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import CustomerHeader from '../../components/CustomerHeader'
import DishRow from '../../components/DishRow'
import { useBtz } from '../../context/BtzContext'

const QUICK_CATS = [
  'Biryani',
  'Kerala Meals',
  'Chicken',
  'Pizza',
  'Burgers & Sandwiches',
  'Momos',
  'Snacks',
  'Cakes & Desserts',
  'Juices & Shakes',
  'Tea & Coffee',
]

export default function RestaurantsPage() {
  const { restaurants, categories, pubInventory } = useBtz()
  const [query, setQuery] = useState('')
  const [onlyOpen, setOnlyOpen] = useState(false)

  const trimmed = query.trim().toLowerCase()

  const allDishes = useMemo(() => {
    const out = []
    restaurants.forEach((shop) => {
      ;(shop.items || []).forEach((item) => {
        const inv = pubInventory[`${shop.name}|${item.name}`]
        out.push({
          ...item,
          shopId: shop.id,
          rest: shop.name,
          available:
            item.available !== false &&
            !item.out &&
            !(inv && inv.out) &&
            (item.qty === undefined || Number(item.qty) > 0),
        })
      })
    })
    return out
  }, [restaurants, pubInventory])

  const filteredShops = useMemo(() => {
    return restaurants.filter((shop) => {
      if (onlyOpen && shop.open === false) return false
      if (!trimmed) return true
      return (
        shop.name.toLowerCase().includes(trimmed) ||
        (shop.meta || '').toLowerCase().includes(trimmed) ||
        (shop.group || '').toLowerCase().includes(trimmed)
      )
    })
  }, [restaurants, onlyOpen, trimmed])

  const matchingDishes = useMemo(() => {
    if (!trimmed) return []
    return allDishes
      .filter((d) => {
        if (onlyOpen) {
          const shop = restaurants.find((r) => String(r.id) === String(d.shopId))
          if (shop && shop.open === false) return false
        }
        return (
          d.name.toLowerCase().includes(trimmed) ||
          (d.category || '').toLowerCase().includes(trimmed) ||
          (d.rest || '').toLowerCase().includes(trimmed)
        )
      })
      .slice(0, 40)
  }, [allDishes, trimmed, onlyOpen, restaurants])

  const groupedShops = useMemo(() => {
    const map = new Map()
    filteredShops.forEach((shop) => {
      const grp = shop.group || 'Partner Kitchens'
      if (!map.has(grp)) map.set(grp, [])
      map.get(grp).push(shop)
    })
    return Array.from(map.entries())
  }, [filteredShops])

  const openCount = useMemo(
    () => restaurants.filter((r) => r.open !== false).length,
    [restaurants]
  )

  return (
    <div className="bz-cust-scope">
      <CustomerHeader active="restaurants" />

      <main className="wrap">
        <section className="hero">
          <div style={{ flex: '1 1 420px' }}>
            <h1>Fresh local food, delivered fast</h1>
            <p>
              Order from {restaurants.length} partner kitchens across{' '}
              {categories.length} categories — currently {openCount} shops open now.
            </p>
            <div className="herosearch">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search restaurants or dishes (e.g. biryani, shawarma, pizza)…"
                aria-label="Search restaurants or dishes"
              />
              {query && (
                <button
                  type="button"
                  className="btn lime"
                  onClick={() => setQuery('')}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="tabs2" role="navigation" aria-label="Browse view">
            <Link to="/restaurants" className="on">
              Restaurants ({restaurants.length})
            </Link>
            <Link to="/categories">Categories ({categories.length})</Link>
          </div>
        </section>

        <div className="chips" aria-label="Quick filters and categories">
          <button
            type="button"
            className="chip"
            aria-pressed={onlyOpen}
            onClick={() => setOnlyOpen((v) => !v)}
          >
            Open now ({openCount})
          </button>
          {QUICK_CATS.map((catName) => (
            <Link
              key={catName}
              to={`/categories?c=${encodeURIComponent(catName)}`}
              className="chip"
              style={{ textDecoration: 'none' }}
            >
              {catName}
            </Link>
          ))}
        </div>

        {trimmed ? (
          <>
            <h2 className="sec">
              Matching Restaurants ({filteredShops.length})
            </h2>
            {filteredShops.length > 0 ? (
              <div className="grid">
                {filteredShops.map((shop) => (
                  <ShopCard key={shop.id} shop={shop} />
                ))}
              </div>
            ) : (
              <div className="empty" style={{ marginBottom: 20 }}>
                <div className="big">🍽️</div>
                <p className="mute">No restaurants matched &ldquo;{query}&rdquo;.</p>
              </div>
            )}

            <h2 className="sec">
              Matching Dishes ({matchingDishes.length}
              {matchingDishes.length === 40 ? '+' : ''})
            </h2>
            {matchingDishes.length > 0 ? (
              <div className="items">
                {matchingDishes.map((dish) => (
                  <DishRow key={dish.id} item={dish} showShop />
                ))}
              </div>
            ) : (
              <div className="empty">
                <div className="big">🔎</div>
                <p className="mute">No dishes matched &ldquo;{query}&rdquo;.</p>
              </div>
            )}
          </>
        ) : groupedShops.length > 0 ? (
          groupedShops.map(([groupName, shops]) => (
            <section key={groupName} aria-label={groupName}>
              <h2 className="sec">
                {groupName}{' '}
                <small className="mute" style={{ fontWeight: 500 }}>
                  ({shops.length})
                </small>
              </h2>
              <div className="grid">
                {shops.map((shop) => (
                  <ShopCard key={shop.id} shop={shop} />
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className="empty">
            <div className="big">🏪</div>
            <p className="mute">No restaurants are currently open with this filter.</p>
          </div>
        )}

        <footer className="foot">
          <div className="panel" style={{ padding: '16px 20px', marginBottom: 14 }}>
            <strong style={{ color: 'var(--pd)' }}>About Bytzo</strong>
            <p className="mute" style={{ margin: '6px 0 0' }}>
              Bytzo delivers freshly cooked food from 30+ trusted partner restaurants to
              homes, offices, and hostels — with live order tracking, GST bills, and
              customer support (Test Mode platform).
            </p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span>Bytzo Food Delivery — Unified Customer, Owner &amp; Admin Portal</span>
            <span style={{ display: 'flex', gap: 14 }}>
              <Link to="/categories">Browse Categories</Link>
              <Link to="/cart">View Cart</Link>
              <Link to="/order-tracking">Track Order</Link>
              <Link to="/login">Portal Login</Link>
            </span>
          </div>
        </footer>
      </main>
    </div>
  )
}

function ShopCard({ shop }) {
  const isOpen = shop.open !== false
  return (
    <Link className="shopcard" to={`/restaurants/${shop.id}`}>
      <span className={`status tag ${isOpen ? 'ok' : 'bad'}`}>
        {isOpen ? 'Open' : 'Closed'}
      </span>
      {shop.image ? (
        <img src={shop.image} alt={shop.name} loading="lazy" />
      ) : (
        <div
          style={{
            height: 160,
            background: 'linear-gradient(135deg,#6a2cd8,#86e02c)',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            fontSize: '2.4rem',
            fontWeight: 800,
          }}
        >
          {shop.name.slice(0, 2).toUpperCase()}
        </div>
      )}
      <div className="body">
        <h3>{shop.name}</h3>
        <div className="mute" style={{ fontSize: '.85rem', marginTop: 4 }}>
          {shop.meta || `${(shop.items || []).length} items`}
        </div>
      </div>
    </Link>
  )
}
