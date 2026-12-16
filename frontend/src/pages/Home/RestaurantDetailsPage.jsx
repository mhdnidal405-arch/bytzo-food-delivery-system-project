import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CustomerHeader from '../../components/CustomerHeader'
import DishRow from '../../components/DishRow'
import { useBtz } from '../../context/BtzContext'

export default function RestaurantDetailsPage() {
  const { shopId } = useParams()
  const { restaurants, pubInventory } = useBtz()
  const [activeCat, setActiveCat] = useState('ALL')
  const [dietFilter, setDietFilter] = useState('all')
  const [search, setSearch] = useState('')

  const shop = useMemo(
    () =>
      restaurants.find(
        (r) =>
          String(r.id) === String(shopId) ||
          (r._id && String(r._id) === String(shopId)) ||
          r.name.toLowerCase() === decodeURIComponent(shopId || '').toLowerCase()
      ),
    [restaurants, shopId]
  )

  const syncedItems = useMemo(() => {
    if (!shop) return []
    return (shop.items || []).map((item) => {
      const inv = pubInventory[`${shop.name}|${item.name}`]
      return {
        ...item,
        shopId: shop.id,
        rest: shop.name,
        available: item.available !== false && !(inv && inv.out),
      }
    })
  }, [shop, pubInventory])

  const shopCategories = useMemo(() => {
    const set = new Set()
    syncedItems.forEach((it) => {
      if (it.category) set.add(it.category)
    })
    return ['ALL', ...Array.from(set)]
  }, [syncedItems])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return syncedItems.filter((it) => {
      if (activeCat !== 'ALL' && it.category !== activeCat) return false
      if (dietFilter === 'veg' && it.diet !== 'veg') return false
      if (dietFilter === 'nonveg' && it.diet !== 'nonveg') return false
      if (q && !it.name.toLowerCase().includes(q) && !(it.category || '').toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [syncedItems, activeCat, dietFilter, search])

  if (!shop) {
    return (
      <div className="bz-cust-scope">
        <CustomerHeader active="restaurants" />
        <main className="wrap" style={{ paddingTop: 32 }}>
          <div className="empty">
            <div className="big">🏪</div>
            <h2>Restaurant not found</h2>
            <p className="mute" style={{ marginTop: 8 }}>
              This restaurant outlet may have been removed or the URL is incorrect.
            </p>
            <Link to="/restaurants" className="btn" style={{ marginTop: 14 }}>
              Back to Restaurants
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const isOpen = shop.open !== false

  return (
    <div className="bz-cust-scope">
      <CustomerHeader active="restaurants" />

      <main className="wrap" style={{ paddingTop: 18 }}>
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <Link to="/restaurants" style={{ textDecoration: 'none', fontWeight: 600 }}>
            ← Back to all restaurants
          </Link>
          <Link to="/categories" style={{ textDecoration: 'none', fontWeight: 600 }}>
            Browse all categories →
          </Link>
        </div>

        <section className="banner">
          {shop.image ? (
            <img src={shop.image} alt={shop.name} />
          ) : (
            <div
              style={{
                width: 130,
                height: 130,
                borderRadius: 16,
                flex: 'none',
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

          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.5rem' }}>{shop.name}</h1>
              <span className={`tag ${isOpen ? 'ok' : 'bad'}`}>
                {isOpen ? 'Open for Orders' : 'Currently Closed'}
              </span>
              {shop.group && <span className="tag">{shop.group}</span>}
            </div>
            <p className="mute" style={{ margin: '6px 0 4px' }}>
              {shop.meta || `${syncedItems.length} menu items`}
            </p>
            {shop.note && (
              <div className="note" style={{ margin: '8px 0 0' }}>
                {shop.note}
              </div>
            )}
          </div>
        </section>

        <div className="chips" style={{ alignItems: 'center' }}>
          <input
            type="search"
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search inside ${shop.name}…`}
            style={{ maxWidth: 280 }}
          />
          <button
            type="button"
            className="chip"
            aria-pressed={dietFilter === 'veg'}
            onClick={() => setDietFilter((d) => (d === 'veg' ? 'all' : 'veg'))}
          >
            ● Veg Only
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={dietFilter === 'nonveg'}
            onClick={() => setDietFilter((d) => (d === 'nonveg' ? 'all' : 'nonveg'))}
          >
            ▲ Non-Veg
          </button>
        </div>

        <div className="tabs" role="tablist" aria-label="Menu categories">
          {shopCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={activeCat === cat}
              onClick={() => setActiveCat(cat)}
            >
              {cat === 'ALL' ? `All (${syncedItems.length})` : cat}
            </button>
          ))}
        </div>

        {filteredItems.length > 0 ? (
          <div className="items">
            {filteredItems.map((item) => (
              <DishRow key={item.id} item={item} showShop={false} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <div className="big">🥣</div>
            <p className="mute">No dishes match your filter in {shop.name}.</p>
          </div>
        )}
      </main>
    </div>
  )
}
