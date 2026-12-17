import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import CustomerHeader from '../../components/CustomerHeader'
import DishRow from '../../components/DishRow'
import { useBtz } from '../../context/BtzContext'

const SCROLL_SPEED = 30 // px per second (matches categeries.html)

export default function CategoriesPage() {
  const { restaurants, categories, pubInventory } = useBtz()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialCat = searchParams.get('c') || 'ALL'
  const [selectedCat, setSelectedCat] = useState(initialCat)
  const [query, setQuery] = useState(() => searchParams.get('q') || '')
  const [dietFilter, setDietFilter] = useState('all') // 'all' | 'veg' | 'nonveg'
  const [under100, setUnder100] = useState(false)
  const [sortPrice, setSortPrice] = useState(false)
  const [draggingUi, setDraggingUi] = useState(false)

  useEffect(() => {
    const paramCat = searchParams.get('c') || 'ALL'
    const paramQ = searchParams.get('q') || ''
    setSelectedCat(paramCat)
    if (paramQ) setQuery(paramQ)
  }, [searchParams])

  const selectCategory = (catName) => {
    setSelectedCat(catName)
    if (catName === 'ALL') {
      setSearchParams({}, { replace: true })
    } else {
      setSearchParams({ c: catName }, { replace: true })
    }
  }

  // Flatten dishes synced with pubInventory
  const allDishes = useMemo(() => {
    const list = []
    restaurants.forEach((shop) => {
      ;(shop.items || []).forEach((item) => {
        const inv = pubInventory[`${shop.name}|${item.name}`]
        list.push({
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
    return list
  }, [restaurants, pubInventory])

  const catCounts = useMemo(() => {
    const counts = {}
    allDishes.forEach((d) => {
      counts[d.category] = (counts[d.category] || 0) + 1
    })
    return counts
  }, [allDishes])

  const filteredDishes = useMemo(() => {
    const q = query.trim().toLowerCase()
    const out = allDishes.filter((d) => {
      if (selectedCat !== 'ALL' && d.category !== selectedCat) return false
      if (dietFilter === 'veg' && d.diet !== 'veg') return false
      if (dietFilter === 'nonveg' && d.diet !== 'nonveg') return false
      if (under100) {
        const p = d.priceMin ?? d.price ?? 999
        if (p > 100) return false
      }
      if (q) {
        const hit =
          d.name.toLowerCase().includes(q) ||
          (d.category || '').toLowerCase().includes(q) ||
          (d.rest || '').toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })

    if (sortPrice) {
      return [...out].sort(
        (a, b) => (a.priceMin ?? a.price ?? 0) - (b.priceMin ?? b.price ?? 0)
      )
    }
    return out
  }, [allDishes, selectedCat, dietFilter, under100, query, sortPrice])

  // Infinite smooth carousel animation matching categeries.html
  const viewportRef = useRef(null)
  const trackRef = useRef(null)
  const stateRef = useRef({
    offset: 0,
    hovered: false,
    dragging: false,
    moved: false,
    startX: 0,
    startOffset: 0,
  })

  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let rafId = 0
    let lastTs = 0

    const halfWidth = () => {
      const track = trackRef.current
      return track ? track.scrollWidth / 2 : 0
    }

    const wrapOffset = (val) => {
      const hw = halfWidth()
      if (!hw) return val
      let v = val % hw
      if (v > 0) v -= hw
      return v
    }

    const step = (ts) => {
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0
      lastTs = ts
      const st = stateRef.current
      if (!reduce && !st.hovered && !st.dragging && dt > 0) {
        st.offset = wrapOffset(st.offset - SCROLL_SPEED * dt)
        if (trackRef.current) {
          trackRef.current.style.transform = `translate3d(${st.offset}px,0,0)`
        }
      }
      rafId = requestAnimationFrame(step)
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [categories.length])

  const nudgeCarousel = (dir) => {
    const track = trackRef.current
    if (!track) return
    const hw = track.scrollWidth / 2 || 1
    let next = (stateRef.current.offset + dir * 240) % hw
    if (next > 0) next -= hw
    stateRef.current.offset = next
    track.style.transform = `translate3d(${next}px,0,0)`
  }

  const onPointerDown = (e) => {
    const st = stateRef.current
    st.dragging = true
    st.moved = false
    st.startX = e.clientX
    st.startOffset = st.offset
    setDraggingUi(true)
  }

  const onPointerMove = (e) => {
    const st = stateRef.current
    if (!st.dragging) return
    const dx = e.clientX - st.startX
    if (Math.abs(dx) > 6) st.moved = true
    const track = trackRef.current
    if (!track) return
    const hw = track.scrollWidth / 2 || 1
    let next = (st.startOffset + dx) % hw
    if (next > 0) next -= hw
    st.offset = next
    track.style.transform = `translate3d(${next}px,0,0)`
  }

  const onPointerUp = () => {
    stateRef.current.dragging = false
    setDraggingUi(false)
    setTimeout(() => {
      stateRef.current.moved = false
    }, 50)
  }

  const doubledCats = useMemo(() => [...categories, ...categories], [categories])

  return (
    <div className="bz-cust-scope">
      <div className="page-categories" style={{ minHeight: '100vh' }}>
        <CustomerHeader active="categories" />

        <main className="wrap">
          <section className="hero">
            <div style={{ flex: '1 1 420px' }}>
              <h1>Browse by Category</h1>
              <p>
                Swipe through {categories.length} fresh food categories or filter across{' '}
                {allDishes.length} dishes from all Bytzo kitchens.
              </p>
              <div className="herosearch">
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search dish, restaurant, or cuisine…"
                  aria-label="Search dishes in categories"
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
              <Link to="/restaurants">Restaurants ({restaurants.length})</Link>
              <Link to="/categories" className="on">
                Categories ({categories.length})
              </Link>
            </div>
          </section>

          <section className="cat-carousel" aria-label="Category carousel">
            <button
              type="button"
              className="car-arrow prev"
              aria-label="Scroll categories left"
              onClick={() => nudgeCarousel(1)}
            >
              ‹
            </button>

            <div
              ref={viewportRef}
              className={`car-viewport${draggingUi ? ' dragging' : ''}`}
              tabIndex={0}
              onMouseEnter={() => {
                stateRef.current.hovered = true
              }}
              onMouseLeave={() => {
                stateRef.current.hovered = false
                if (stateRef.current.dragging) onPointerUp()
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') nudgeCarousel(1)
                if (e.key === 'ArrowRight') nudgeCarousel(-1)
              }}
            >
              <div ref={trackRef} className="car-track">
                {doubledCats.map((cat, idx) => {
                  const active = selectedCat === cat.name
                  const count = catCounts[cat.name] || 0
                  return (
                    <button
                      key={`${cat.name}-${idx}`}
                      type="button"
                      className="cat-card"
                      aria-pressed={active}
                      onClick={() => {
                        if (stateRef.current.moved) return
                        selectCategory(active ? 'ALL' : cat.name)
                      }}
                    >
                      <span className="cc-img">
                        {cat.image ? (
                          <img src={cat.image} alt={cat.name} />
                        ) : (
                          <span
                            style={{
                              display: 'grid',
                              placeItems: 'center',
                              height: 118,
                              fontSize: '2.5rem',
                              background: 'var(--pl)',
                            }}
                          >
                            {cat.emoji || '🍽️'}
                          </span>
                        )}
                      </span>
                      <span className="cc-name">{cat.name}</span>
                      <span className="cc-count">{count} dishes</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              className="car-arrow next"
              aria-label="Scroll categories right"
              onClick={() => nudgeCarousel(-1)}
            >
              ›
            </button>
          </section>

          <div className="cat-toolbar">
            <button
              type="button"
              className="chip all"
              aria-pressed={selectedCat === 'ALL'}
              onClick={() => selectCategory('ALL')}
            >
              All Categories ({allDishes.length})
            </button>

            <button
              type="button"
              className="chip"
              aria-pressed={dietFilter === 'veg'}
              onClick={() =>
                setDietFilter((d) => (d === 'veg' ? 'all' : 'veg'))
              }
            >
              ● Pure Veg
            </button>

            <button
              type="button"
              className="chip"
              aria-pressed={dietFilter === 'nonveg'}
              onClick={() =>
                setDietFilter((d) => (d === 'nonveg' ? 'all' : 'nonveg'))
              }
            >
              ▲ Non-Veg
            </button>

            <button
              type="button"
              className="chip"
              aria-pressed={under100}
              onClick={() => setUnder100((v) => !v)}
            >
              Under ₹100
            </button>

            <button
              type="button"
              className="chip"
              aria-pressed={sortPrice}
              onClick={() => setSortPrice((v) => !v)}
            >
              Price: Low → High
            </button>
          </div>

          <div className="res-head" style={{ margin: '18px 0 12px' }}>
            <h2 className="sec" style={{ margin: 0 }}>
              {selectedCat === 'ALL' ? 'All Menu Dishes' : selectedCat}
            </h2>
            <small>Showing {filteredDishes.length} items</small>
          </div>

          {filteredDishes.length > 0 ? (
            <div className="items">
              {filteredDishes.map((dish) => (
                <DishRow key={dish.id} item={dish} showShop />
              ))}
            </div>
          ) : (
            <div className="empty">
              <div className="big">🍽️</div>
              <p className="mute">No dishes match your active filters.</p>
              <button
                type="button"
                className="btn ghost"
                style={{ marginTop: 12 }}
                onClick={() => {
                  selectCategory('ALL')
                  setDietFilter('all')
                  setUnder100(false)
                  setQuery('')
                  setSortPrice(false)
                }}
              >
                Reset all filters
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
