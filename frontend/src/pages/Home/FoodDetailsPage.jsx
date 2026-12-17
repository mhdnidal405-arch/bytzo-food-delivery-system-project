import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import CustomerHeader from '../../components/CustomerHeader'
import DishRow from '../../components/DishRow'
import { useBtz } from '../../context/BtzContext'
import { DIET_LABELS } from '../../data/initialStore'
import { priceRangeText } from '../../utils/helpers'

export default function FoodDetailsPage() {
  const { itemId } = useParams()
  const navigate = useNavigate()
  const { restaurants, categories, pubInventory, getItemQty, addToCart } = useBtz()
  const decodedId = decodeURIComponent(itemId || '')

  const match = useMemo(() => {
    for (const shop of restaurants) {
      const found = (shop.items || []).find((it) => String(it.id) === String(decodedId))
      if (found) {
        const inv = pubInventory[`${shop.name}|${found.name}`]
        return {
          shop,
          item: {
            ...found,
            shopId: shop.id,
            rest: shop.name,
            available: found.available !== false && !(inv && inv.out),
          },
        }
      }
    }
    return null
  }, [restaurants, pubInventory, decodedId])

  if (!match) {
    return (
      <div className="bz-cust-scope">
        <CustomerHeader active="categories" />
        <main className="wrap" style={{ paddingTop: 32 }}>
          <div className="empty">
            <div className="big">🍽️</div>
            <h2>Dish not found</h2>
            <p className="mute" style={{ marginTop: 8 }}>
              We couldn&apos;t find this food item in the current menu catalog.
            </p>
            <div style={{ marginTop: 16, display: 'flex', gap: 10, justifyContent: 'center' }}>
              <Link to="/restaurants" className="btn">
                All Restaurants
              </Link>
              <Link to="/categories" className="btn ghost">
                Browse Categories
              </Link>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const { shop, item } = match
  const catObj = categories.find((c) => c.name === item.category)
  const imageSrc = item.image || (catObj && catObj.image) || shop.image || ''
  const qty = getItemQty(item.id)
  const shopOpen = shop.open !== false
  const isItemAvailable =
    item.available !== false &&
    !item.out &&
    (item.qty === undefined || Number(item.qty) > 0)
  const canOrder = shopOpen && isItemAvailable

  const cartItemPayload = {
    id: item.id,
    name: item.name,
    note: item.desc || shop.name,
    price: item.priceMin ?? item.price ?? 100,
    icon: catObj?.emoji || '🍽️',
    shopId: shop.id,
    rest: shop.name,
  }

  const moreFromShop = (shop.items || [])
    .filter((it) => it.id !== item.id)
    .slice(0, 6)
    .map((it) => {
      const inv = pubInventory[`${shop.name}|${it.name}`]
      return {
        ...it,
        shopId: shop.id,
        rest: shop.name,
        available: it.available !== false && !(inv && inv.out),
      }
    })

  return (
    <div className="bz-cust-scope">
      <CustomerHeader active="categories" />

      <main className="wrap" style={{ paddingTop: 20 }}>
        <div style={{ marginBottom: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Link to="/restaurants" style={{ textDecoration: 'none', fontWeight: 600 }}>
            Restaurants
          </Link>
          <span className="mute">/</span>
          <Link to={`/restaurants/${shop.id}`} style={{ textDecoration: 'none', fontWeight: 600 }}>
            {shop.name}
          </Link>
          <span className="mute">/</span>
          <span className="mute">{item.name}</span>
        </div>

        <section className="panel" style={{ marginBottom: 24 }}>
          <div className="cols" style={{ alignItems: 'center' }}>
            <div>
              {imageSrc ? (
                <img
                  src={imageSrc}
                  alt={item.name}
                  style={{
                    width: '100%',
                    maxHeight: 320,
                    objectFit: 'cover',
                    borderRadius: 18,
                    display: 'block',
                  }}
                />
              ) : (
                <div
                  style={{
                    height: 260,
                    borderRadius: 18,
                    background: 'var(--pl)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '4rem',
                  }}
                >
                  {catObj?.emoji || '🍽️'}
                </div>
              )}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                <span className={`diet ${item.diet || 'unknown'}`}>
                  {DIET_LABELS[item.diet || 'unknown']}
                </span>
                <Link
                  to={`/categories?c=${encodeURIComponent(item.category || '')}`}
                  className="tag"
                  style={{ textDecoration: 'none' }}
                >
                  {item.category}
                </Link>
                <span className={`tag ${canOrder ? 'ok' : 'bad'}`}>
                  {!shopOpen ? 'Outlet Closed' : isItemAvailable ? 'In Stock' : 'Out of Stock'}
                </span>
              </div>

              <h1 style={{ fontSize: '1.75rem', marginBottom: 8 }}>{item.name}</h1>

              <div className="price" style={{ fontSize: '1.35rem', color: 'var(--pd)', marginBottom: 10 }}>
                {priceRangeText(item)}
              </div>

              {item.isEstimate && (
                <div className="note">
                  Estimated menu pricing — final weight/portion billing confirmed by {shop.name}.
                </div>
              )}

              <p className="mute" style={{ margin: '10px 0 18px' }}>
                {item.desc ||
                  `Freshly prepared ${item.name} from ${shop.name}. Packed hygienically in Bytzo insulated bags.`}
              </p>

              <Link
                to={`/restaurants/${shop.id}`}
                className="shopchip"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                {shop.image && <img src={shop.image} alt={shop.name} />}
                <div>
                  <strong>{shop.name}</strong>
                  <div className="mute" style={{ fontSize: '.82rem' }}>
                    {shop.meta || 'View full outlet menu'}
                  </div>
                </div>
              </Link>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 16 }}>
                {!canOrder ? (
                  <button type="button" className="btn" disabled>
                    {!shopOpen ? 'Restaurant Closed' : 'Currently Unavailable'}
                  </button>
                ) : qty > 0 ? (
                  <>
                    <span className="qty flat" style={{ padding: '4px 6px' }}>
                      <button
                        type="button"
                        onClick={() => addToCart(cartItemPayload, -1)}
                      >
                        −
                      </button>
                      <span style={{ padding: '0 10px' }}>{qty} in cart</span>
                      <button
                        type="button"
                        onClick={() => addToCart(cartItemPayload, 1)}
                      >
                        +
                      </button>
                    </span>
                    <button
                      type="button"
                      className="btn lime"
                      onClick={() => navigate('/checkout')}
                    >
                      Proceed to Checkout →
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => addToCart(cartItemPayload, 1)}
                  >
                    Add to Cart — {priceRangeText(item)}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {moreFromShop.length > 0 && (
          <section>
            <h2 className="sec">More from {shop.name}</h2>
            <div className="items">
              {moreFromShop.map((it) => (
                <DishRow key={it.id} item={it} showShop={false} />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
