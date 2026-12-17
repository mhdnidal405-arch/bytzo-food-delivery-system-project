import { Link } from 'react-router-dom'
import { useBtz } from '../context/BtzContext'
import { DIET_LABELS } from '../data/initialStore'
import { priceRangeText } from '../utils/helpers'

export default function DishRow({ item, showShop = true }) {
  const { restaurants, categories, getItemQty, addToCart } = useBtz()

  const shop = restaurants.find((r) => String(r.id) === String(item.shopId) || r.name === item.rest)
  const cat = categories.find((c) => c.name === item.category)
  const thumb = item.image || (cat && cat.image) || (shop && shop.image) || ''
  const qty = getItemQty(item.id)
  const shopOpen = shop ? shop.open !== false : true
  const isAvailable =
    item.available !== false &&
    !item.out &&
    (item.qty === undefined || Number(item.qty) > 0)

  const cartItemPayload = {
    id: item.id,
    name: item.name,
    note: item.desc || shop?.name || 'Freshly prepared',
    price: item.priceMin ?? item.price ?? 100,
    icon: cat?.emoji || '🍽️',
    shopId: item.shopId || shop?.id,
    rest: shop?.name || item.rest,
  }

  return (
    <article className="item">
      <div>
        <span className={`diet ${item.diet || 'unknown'}`}>
          {DIET_LABELS[item.diet || 'unknown']}
        </span>
        <h4>
          <Link
            to={`/food/${encodeURIComponent(item.id)}`}
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            {item.name}
          </Link>
        </h4>
        <div className="price">{priceRangeText(item)}</div>
        {showShop && shop && (
          <Link to={`/restaurants/${shop.id}`}>
            <small>{shop.name}</small>
          </Link>
        )}
      </div>

      <div className="thumb">
        {thumb ? (
          <Link to={`/food/${encodeURIComponent(item.id)}`}>
            <img src={thumb} alt={item.name} />
          </Link>
        ) : (
          <div
            style={{
              width: 104,
              height: 88,
              borderRadius: 14,
              background: 'var(--pl)',
              display: 'grid',
              placeItems: 'center',
              fontSize: '2rem',
            }}
          >
            {cat?.emoji || '🍽️'}
          </div>
        )}

        {!shopOpen ? (
          <span className="soldout">Shop closed</span>
        ) : !isAvailable ? (
          <span className="soldout">Unavailable</span>
        ) : qty > 0 ? (
          <span className="qty">
            <button
              type="button"
              onClick={() => addToCart(cartItemPayload, -1)}
              aria-label={`Remove one ${item.name}`}
            >
              −
            </button>
            {qty}
            <button
              type="button"
              onClick={() => addToCart(cartItemPayload, 1)}
              aria-label={`Add one ${item.name}`}
            >
              +
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="add"
            onClick={() => addToCart(cartItemPayload, 1)}
            aria-label={`Add ${item.name}`}
          >
            ADD
          </button>
        )}
      </div>
    </article>
  )
}
