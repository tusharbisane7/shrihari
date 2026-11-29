import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Percent,
  ArrowUpRight,
  Clock,
  Sparkles,
  Utensils,
  Flame,
  UtensilsCrossed,
  Zap,
  ChevronRight,
  Coffee,
  Cookie,
  Soup,
  Salad,
  IceCream,
  Croissant,
} from 'lucide-react';

import { api } from '../../services/api';
import type { MenuItem, PortionSize } from '../../services/menu';

import {
  getBasePrice,
  getDiscountedPrice,
  getDiscountValue,
} from '../../services/menu';

import { useCart } from '../../hooks/useCart';
import { getSession } from '../../utils/session';

import './CustomerMenu.scss';

export default function MenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [cat, setCat] = useState('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [placeholderIdx, setPlaceholderIdx] = useState(0);

  const cart = useCart();
  const session = getSession();

  useEffect(() => {
    let active = true;

    const loadMenu = async () => {
      try {
        setLoading(true);
        setError('');

        const data = await api<MenuItem[]>('/menu');

        if (active) {
          setItems(data.filter((item) => item.available));
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load menu'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadMenu();

    return () => {
      active = false;
    };
  }, []);

  // Real-time cycling search placeholder based on actual menu items
  const searchHints = useMemo(() => {
    const names = items.slice(0, 4).map((i) => `Search "${i.name}"...`);
    return names.length > 0
      ? names
      : ['Search "Kachori"...', 'Search "Samosa"...', 'Search dishes...'];
  }, [items]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % searchHints.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [searchHints.length]);

  const categories = useMemo(
    () => [
      'All',
      ...Array.from(new Set(items.map((item) => item.category))),
    ],
    [items]
  );

  const list = useMemo(
    () =>
      items.filter(
        (item) =>
          (cat === 'All' || item.category === cat) &&
          `${item.name} ${item.description}`
            .toLowerCase()
            .includes(query.toLowerCase())
      ),
    [items, cat, query]
  );

  // Show up to 3 specials, prioritizing discounted items first, then other fresh picks
  const featuredDeals = useMemo(() => {
    if (items.length === 0) return [];
    const discounted = items.filter((item) => getDiscountValue(item) > 0);
    const others = items.filter((item) => getDiscountValue(item) === 0);
    return [...discounted, ...others].slice(0, 3);
  }, [items]);

  const getCategoryIcon = (categoryName: string) => {
    const key = categoryName.trim().toLowerCase();
    if (key === 'all') return <Sparkles size={16} />;
    if (key.includes('breakfast') || key.includes('nashta') || key.includes('morning'))
      return <Croissant size={16} />;
    if (key.includes('snack') || key.includes('chaat') || key.includes('fried'))
      return <Flame size={16} />;
    if (key.includes('tea') || key.includes('chai') || key.includes('coffee') || key.includes('beverage') || key.includes('drink'))
      return <Coffee size={16} />;
    if (key.includes('sweet') || key.includes('dessert') || key.includes('mithai'))
      return <IceCream size={16} />;
    if (key.includes('thali') || key.includes('meal') || key.includes('lunch') || key.includes('dinner'))
      return <Soup size={16} />;
    if (key.includes('salad') || key.includes('healthy'))
      return <Salad size={16} />;
    if (key.includes('bakery') || key.includes('cookie'))
      return <Cookie size={16} />;
    return <Utensils size={16} />;
  };

  const getQuantity = (item: MenuItem, size: PortionSize) => {
    return (
      cart.cart.find(
        (line) => line.item._id === item._id && line.size === size
      )?.qty || 0
    );
  };

  const addItem = (item: MenuItem, size: PortionSize) => {
    cart.add(item, size);
  };

  const updateQuantity = (
    item: MenuItem,
    size: PortionSize,
    qty: number
  ) => {
    cart.update(item._id, size, qty);
  };

  const hasValidImage = (img?: string) =>
    Boolean(img && img.trim() && !img.includes('placehold.co'));

  const renderPrice = (item: MenuItem, size: PortionSize) => {
    const basePrice = getBasePrice(item, size);
    const finalPrice = getDiscountedPrice(item, size);
    const hasDiscount = getDiscountValue(item) > 0;

    return (
      <div className="menu-price">
        <small className="portion-tag">
          {size === 'half' ? 'Half' : 'Full'}
        </small>
        <div className="price-values">
          <strong>₹{finalPrice}</strong>
          {hasDiscount && <del>₹{basePrice}</del>}
        </div>
      </div>
    );
  };

  const renderQuantityControl = (item: MenuItem, size: PortionSize) => {
    const qty = getQuantity(item, size);

    if (qty === 0) {
      return (
        <button
          type="button"
          className={size === 'full' ? 'add-food' : 'add-half'}
          onClick={() => addItem(item, size)}
          aria-label={`Add ${size} ${item.name}`}
        >
          {size === 'full' ? (
            'ADD'
          ) : (
            <>
              Half <Plus size={11} strokeWidth={3} />
            </>
          )}
        </button>
      );
    }

    return (
      <div
        className={`menu-quantity-control ${
          size === 'half' ? 'half-quantity' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => updateQuantity(item, size, qty - 1)}
          aria-label={`Decrease ${item.name} ${size} quantity`}
        >
          <Minus size={13} strokeWidth={3} />
        </button>

        <strong key={qty} className="qty-pop">
          {qty}
        </strong>

        <button
          type="button"
          onClick={() => updateQuantity(item, size, qty + 1)}
          aria-label={`Increase ${item.name} ${size} quantity`}
        >
          <Plus size={13} strokeWidth={3} />
        </button>
      </div>
    );
  };

  const tableLabel =
    session?.table || localStorage.getItem('qrTable') || '2';

  return (
    <div className="menu-page">
      {/* =====================================================
          FULL-BLEED BLINKIT GOLDEN AMBER HERO ZONE WITH PATTERN
      ===================================================== */}
      <header className="blinkit-hero">
        {/* Decorative background pattern & floating glow orbs */}
        <div className="hero-pattern-overlay" aria-hidden="true" />
        <div className="hero-ambient-orb orb-1" aria-hidden="true" />
        <div className="hero-ambient-orb orb-2" aria-hidden="true" />

        <div className="hero-inner">
          {/* TOP BRAND & TABLE BAR */}
          <div className="hero-top-bar">
            <div className="brand-block">
              <div className="prep-eta">
                <span className="live-dot" aria-hidden="true" />
                <Clock size={12} strokeWidth={2.75} />
                <span>10–15 mins</span>
                <span className="table-pill">TABLE {tableLabel}</span>
              </div>

              <h1>
                SHRI HARI{' '}
                <span className="user-greet">
                  · Hi {session?.name || 'there'}!
                </span>
              </h1>
              <p>Fresh flavours, served hot to your table.</p>
            </div>

            {/* TOP CART ICON LINK */}
            <Link
              to="/cart"
              className="cart-bubble"
              aria-label="Open cart"
            >
              <ShoppingBag size={20} />
              <b key={cart.count}>{cart.count}</b>
            </Link>
          </div>

          {/* SEARCH BAR */}
          <div className="menu-search">
            <Search size={18} />

            <input
              type="search"
              placeholder={searchHints[placeholderIdx]}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />

            {query && (
              <button
                type="button"
                className="clear-search"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          {/* CATEGORY TABS WITH SMART ICONS */}
          <nav className="category-row" aria-label="Menu categories">
            {categories.map((category, idx) => (
              <button
                type="button"
                key={category}
                className={cat === category ? 'active' : ''}
                style={{ animationDelay: `${idx * 45}ms` }}
                onClick={() => setCat(category)}
              >
                <span className="cat-icon">{getCategoryIcon(category)}</span>
                <span>{category}</span>
              </button>
            ))}
          </nav>

          {/* FESTIVE SPECIALS BANNER + PROMO BENTO */}
          {!loading && !error && !query && featuredDeals.length > 0 && (
            <div className="hero-promo-section">
              <div className="promo-festive-header">
                <Zap size={18} className="bolt-pulse" />
                <div className="festive-title-box">
                  <h2>SHRI HARI SPECIALS</h2>
                  <span>FRESH & HOT TODAY</span>
                </div>
                <Flame size={18} className="flame-pulse" />
              </div>

              <div
                className={`promo-bento-grid cols-${featuredDeals.length}`}
              >
                {featuredDeals.map((deal, index) => {
                  const discountVal = getDiscountValue(deal);
                  return (
                    <button
                      type="button"
                      key={deal._id}
                      className="promo-mini-card"
                      style={{ animationDelay: `${120 + index * 85}ms` }}
                      onClick={() => addItem(deal, 'full')}
                    >
                      <span className="promo-green-badge">
                        {discountVal > 0
                          ? deal.discountType === 'flat'
                            ? `₹${discountVal} OFF`
                            : `Up to ${discountVal}% OFF`
                          : 'FRESH PICK'}
                      </span>

                      <strong>{deal.name}</strong>

                      <div className="promo-mini-thumb">
                        {hasValidImage(deal.image) ? (
                          <img src={deal.image} alt={deal.name} />
                        ) : (
                          <div className="dish-fallback-art">
                            <UtensilsCrossed size={20} />
                            <span>{deal.category}</span>
                          </div>
                        )}
                      </div>

                      <span className="promo-mini-price">
                        ₹{getDiscountedPrice(deal, 'full')} · + Add
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* SCALLOPED ZIG-ZAG EDGE */}
        <div className="hero-scallop-edge" aria-hidden="true" />
      </header>

      {/* =====================================================
          MAIN MENU BODY
      ===================================================== */}
      <main className="menu-body">
        {/* INLINE CHECKOUT BAR — BELOW HERO & ABOVE CUSTOMER MENU */}
        {cart.count > 0 && (
          <div className="inline-checkout-strip">
            <div className="checkout-strip-left">
              <div className="checkout-bag-badge">
                <ShoppingBag size={18} />
                <span key={cart.count}>{cart.count}</span>
              </div>

              <div className="checkout-strip-meta">
                <strong>
                  {cart.count} {cart.count === 1 ? 'item' : 'items'} in cart · ₹
                  {cart.total.toFixed(2)}
                </strong>
                <span>Ready to serve hot at Table {tableLabel}</span>
              </div>
            </div>

            <Link to="/cart" className="checkout-strip-btn">
              <span>Checkout</span>
              <ChevronRight size={16} strokeWidth={2.8} />
            </Link>
          </div>
        )}

        {loading && (
          <div className="menu-loading">
            <div className="menu-loader-dots">
              <span />
              <span />
              <span />
            </div>
            <p>Preparing your menu...</p>
          </div>
        )}

        {error && (
          <div className="menu-error">
            <div>
              <strong>Something went wrong</strong>
              <p>{error}</p>
            </div>
            <button type="button" onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        )}

        {!loading && !error && list.length === 0 && (
          <div className="menu-empty">
            <div className="menu-empty-icon">
              <Search size={27} />
            </div>
            <h3>No dishes found</h3>
            <p>Try another search or category.</p>
            {(query || cat !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCat('All');
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {!loading && !error && list.length > 0 && (
          <>
            <div className="menu-results-heading">
              <div>
                <span>OUR MENU</span>
                <h2>{cat === 'All' ? 'Bestsellers & Dishes' : cat}</h2>
              </div>

              <small>{list.length} items</small>
            </div>

            <div className="menu-grid" key={`${cat}-${query}`}>
              {list.map((item, idx) => {
                const hasDiscount = getDiscountValue(item) > 0;

                return (
                  <article
                    className="food-card"
                    key={item._id}
                    style={{ animationDelay: `${idx * 65}ms` }}
                  >
                    <div className="food-image">
                      {hasValidImage(item.image) ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          loading="lazy"
                        />
                      ) : (
                        <div className="dish-fallback-art card-fallback">
                          <UtensilsCrossed size={26} />
                          <span>{item.name}</span>
                        </div>
                      )}

                      {hasDiscount && (
                        <span className="discount">
                          <Percent size={11} strokeWidth={3} />
                          {item.discountType === 'flat'
                            ? `₹${getDiscountValue(item)} OFF`
                            : `${getDiscountValue(item)}% OFF`}
                        </span>
                      )}

                      <span className="card-category-pill">
                        {item.category}
                      </span>
                    </div>

                    <div className="food-info">
                      <h3>{item.name}</h3>
                      {item.description?.trim() && (
                        <p>{item.description}</p>
                      )}

                      <div className="food-price-row">
                        {renderPrice(item, 'full')}
                        {renderQuantityControl(item, 'full')}
                      </div>

                      {item.halfPrice !== null &&
                        item.halfPrice !== undefined && (
                          <div className="food-half-row">
                            {renderPrice(item, 'half')}
                            {renderQuantityControl(item, 'half')}
                          </div>
                        )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {/* POWERED BY VYNTARA */}
        <footer className="menu-powered-footer">
          <div className="powered-divider">
            <span />
            <small>POWERED BY</small>
            <span />
          </div>

          <a
            href="https://vyntaralabs.tech"
            target="_blank"
            rel="noopener noreferrer"
            className="vyntara-brand"
            aria-label="Visit Vyntara Technologies website"
          >
            <span className="vyntara-mark">V</span>

            <span className="vyntara-name">
              <strong>VYNTARA</strong>
              <small>TECHNOLOGIES</small>
            </span>

            <ArrowUpRight className="vyntara-external" size={15} />
          </a>

          <p>Digital Solutions. Endless Possibilities.</p>

          <span className="powered-copyright">
            © {new Date().getFullYear()} Vyntara Technologies
          </span>
        </footer>
      </main>
    </div>
  );
}