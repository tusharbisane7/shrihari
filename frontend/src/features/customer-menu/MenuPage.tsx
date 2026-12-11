import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

interface FlyingFoodItem {
  id: number;
  src: string;
  name: string;
  startX: number;
  startY: number;
  size: number;
  endX: number;
  endY: number;
}

const canVibrate = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

const vibrateTap = () => {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(35);
  } catch {
    // Ignore unsupported or blocked calls
  }
};

const vibrateFoodAdd = () => {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(0);
    navigator.vibrate(320);
  } catch {
    // Ignore unsupported or blocked calls
  }
};

export default function MenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [cat, setCat] = useState('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [placeholderIdx, setPlaceholderIdx] = useState(0);

  // Show side-docked checkout button when scrolled down and items are in cart
  const [scrolledDown, setScrolledDown] = useState(false);

  // Fly-to-cart state & cart catch feedback
  const [flyingItems, setFlyingItems] = useState<FlyingFoodItem[]>([]);
  const [cartCatching, setCartCatching] = useState(false);
  const cartBtnRef = useRef<HTMLAnchorElement | null>(null);
  const catchTimerRef = useRef<number | null>(null);

  const cart = useCart();
  const session = getSession();

  // Track vertical scroll for side-docked checkout button
  useEffect(() => {
    const onScroll = () => {
      setScrolledDown(window.scrollY > 170);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Vibrate on any button / link / interactive tap in the menu page
  useEffect(() => {
    if (!canVibrate()) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      const control = target?.closest(
        'button, a, [role="button"]'
      ) as HTMLElement | null;

      if (!control || control.hasAttribute('disabled')) return;
      if (control.dataset.foodAdd === 'true') return;

      vibrateTap();
    };

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // Randomized organic arrangement for Toran only (no fairy lights)
  const toranDrops = useMemo(
    () => [
      { left: 7, drop: 18, rot: -8, tone: 'orange', delay: 0.1 },
      { left: 18, drop: 24, rot: 6, tone: 'gold', delay: 0.5 },
      { left: 30, drop: 16, rot: -5, tone: 'orange', delay: 0.9 },
      { left: 42, drop: 25, rot: 7, tone: 'gold', delay: 0.3 },
      { left: 55, drop: 17, rot: -6, tone: 'orange', delay: 0.7 },
      { left: 68, drop: 24, rot: 5, tone: 'gold', delay: 1.1 },
      { left: 81, drop: 18, rot: -7, tone: 'orange', delay: 0.4 },
      { left: 92, drop: 22, rot: 6, tone: 'gold', delay: 0.8 },
    ],
    []
  );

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
      if (catchTimerRef.current) {
        window.clearTimeout(catchTimerRef.current);
      }
    };
  }, []);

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

  const featuredDeals = useMemo(() => {
    if (items.length === 0) return [];
    const discounted = items.filter((item) => getDiscountValue(item) > 0);
    const others = items.filter((item) => getDiscountValue(item) === 0);
    return [...discounted, ...others].slice(0, 3);
  }, [items]);

  const getCategoryIcon = (categoryName: string) => {
    const key = categoryName.trim().toLowerCase();
    if (key === 'all') return <Sparkles size={16} />;
    if (
      key.includes('breakfast') ||
      key.includes('nashta') ||
      key.includes('morning')
    )
      return <Croissant size={16} />;
    if (key.includes('snack') || key.includes('chaat') || key.includes('fried'))
      return <Flame size={16} />;
    if (
      key.includes('tea') ||
      key.includes('chai') ||
      key.includes('coffee') ||
      key.includes('beverage') ||
      key.includes('drink')
    )
      return <Coffee size={16} />;
    if (
      key.includes('sweet') ||
      key.includes('dessert') ||
      key.includes('mithai')
    )
      return <IceCream size={16} />;
    if (
      key.includes('thali') ||
      key.includes('meal') ||
      key.includes('lunch') ||
      key.includes('dinner')
    )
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

  const triggerFlyToCart = (
    item: MenuItem,
    sourceEl?: HTMLElement | null
  ) => {
    const cartEl = cartBtnRef.current;
    if (!cartEl) return;

    const cardRoot = sourceEl?.closest(
      '.promo-mini-card, .food-card'
    ) as HTMLElement | null;
    const imgEl = cardRoot?.querySelector('img') as HTMLImageElement | null;
    const originEl = imgEl || sourceEl || cardRoot;
    if (!originEl) return;

    const startRect = originEl.getBoundingClientRect();
    const endRect = cartEl.getBoundingClientRect();

    const size = Math.min(Math.max(startRect.width * 0.65, 48), 64);
    const startX = startRect.left + startRect.width / 2 - size / 2;
    const startY = startRect.top + startRect.height / 2 - size / 2;
    const endX = endRect.left + endRect.width / 2 - size / 2;
    const endY = endRect.top + endRect.height / 2 - size / 2;

    const id = Date.now() + Math.random();

    setFlyingItems((prev) => [
      ...prev,
      {
        id,
        src: hasValidImage(item.image) ? item.image! : '',
        name: item.name,
        startX,
        startY,
        size,
        endX,
        endY,
      },
    ]);

    window.setTimeout(() => {
      setCartCatching(true);
      if (catchTimerRef.current) window.clearTimeout(catchTimerRef.current);
      catchTimerRef.current = window.setTimeout(() => {
        setCartCatching(false);
      }, 480);
    }, 920);

    window.setTimeout(() => {
      setFlyingItems((prev) => prev.filter((f) => f.id !== id));
    }, 1050);
  };

  const addItem = (
    item: MenuItem,
    size: PortionSize,
    sourceEl?: HTMLElement | null
  ) => {
    vibrateFoodAdd();
    triggerFlyToCart(item, sourceEl);
    cart.add(item, size);
  };

  const updateQuantity = (
    item: MenuItem,
    size: PortionSize,
    qty: number,
    sourceEl?: HTMLElement | null
  ) => {
    const currentQty = getQuantity(item, size);
    if (qty > currentQty) {
      vibrateFoodAdd();
      triggerFlyToCart(item, sourceEl);
    } else {
      vibrateTap();
    }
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
          data-food-add="true"
          className={size === 'full' ? 'add-food' : 'add-half'}
          onClick={(e) => addItem(item, size, e.currentTarget)}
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
          onClick={(e) => updateQuantity(item, size, qty - 1, e.currentTarget)}
          aria-label={`Decrease ${item.name} ${size} quantity`}
        >
          <Minus size={13} strokeWidth={3} />
        </button>

        <strong key={qty} className="qty-pop">
          {qty}
        </strong>

        <button
          type="button"
          data-food-add="true"
          onClick={(e) => updateQuantity(item, size, qty + 1, e.currentTarget)}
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
      <header className="blinkit-hero">
        <div className="hero-pattern-overlay" aria-hidden="true" />
        <div className="hero-ambient-orb orb-1" aria-hidden="true" />
        <div className="hero-ambient-orb orb-2" aria-hidden="true" />

        {/* DELICATE FESTIVE TORAN ONLY */}
        <div className="hero-festive-toran" aria-hidden="true">
          <svg
            className="toran-cord-svg"
            viewBox="0 0 400 28"
            preserveAspectRatio="none"
          >
            <path
              d="M0,4 Q50,20 105,7 T215,15 T320,6 T400,17"
              fill="none"
              stroke="rgba(120, 53, 15, 0.25)"
              strokeWidth="1.2"
            />
          </svg>

          {toranDrops.map((drop, idx) => (
            <div
              key={`toran-${idx}`}
              className={`toran-cluster tone-${drop.tone}`}
              style={{
                left: `${drop.left}%`,
                height: `${drop.drop}px`,
                animationDelay: `${drop.delay}s`,
                ['--toran-rot' as string]: `${drop.rot}deg`,
              }}
            >
              <span className="mango-leaf" />
              <span className="marigold-flower" />
            </div>
          ))}
        </div>

        <div className="hero-inner">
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

            <Link
              ref={cartBtnRef}
              to="/cart"
              className={`cart-bubble ${cartCatching ? 'cart-catching' : ''}`}
              aria-label="Open cart"
            >
              <ShoppingBag size={20} />
              <b key={cart.count}>{cart.count}</b>
              {cartCatching && <span className="cart-plus-toast">+1</span>}
            </Link>
          </div>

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

          {!loading && !error && !query && featuredDeals.length > 0 && (
            <div className="hero-promo-section">
              <div className="promo-festive-header">
                <Zap size={18} className="bolt-pulse" />
                <div className="festive-title-box">
                  <h2 className="specials-fade-title">SHRI HARI SPECIALS</h2>
                  <span className="specials-fade-sub">FRESH & HOT TODAY</span>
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
                      data-food-add="true"
                      key={deal._id}
                      className="promo-mini-card"
                      style={{
                        animationDelay: `${120 + index * 85}ms`,
                        ['--wave-delay' as string]: `${index * 0.45}s`,
                      }}
                      onClick={(e) => addItem(deal, 'full', e.currentTarget)}
                    >
                      <span className="promo-green-badge promo-text-fade">
                        {discountVal > 0
                          ? deal.discountType === 'flat'
                            ? `₹${discountVal} OFF`
                            : `Up to ${discountVal}% OFF`
                          : 'FRESH PICK'}
                      </span>

                      <strong className="promo-text-fade">{deal.name}</strong>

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

                      <span className="promo-mini-price promo-text-fade">
                        ₹{getDiscountedPrice(deal, 'full')} · + Add
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="hero-scallop-edge" aria-hidden="true" />
      </header>

      <main className="menu-body">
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

      {/* FLOATING SIDE CHECKOUT BUTTON ON SCROLL (ONLY WHEN ITEMS ADDED) */}
      {cart.count > 0 &&
        scrolledDown &&
        typeof document !== 'undefined' &&
        createPortal(
          <Link
            to="/cart"
            className="floating-side-checkout"
            aria-label={`Checkout ${cart.count} items for ₹${cart.total.toFixed(0)}`}
          >
            <span className="side-checkout-badge">{cart.count}</span>
            <ShoppingBag size={18} strokeWidth={2.4} />
            <strong>Checkout</strong>
            <small>₹{cart.total.toFixed(0)}</small>
          </Link>,
          document.body
        )}

      {/* UNCLIPPED PORTAL LAYER FOR 1.0s PARABOLIC FOOD FLY-TO-CART */}
      {typeof document !== 'undefined' &&
        flyingItems.length > 0 &&
        createPortal(
          <div className="food-fly-portal" aria-hidden="true">
            {flyingItems.map((fly) => (
              <div
                key={fly.id}
                className="flying-food-clone"
                style={{
                  left: `${fly.startX}px`,
                  top: `${fly.startY}px`,
                  width: `${fly.size}px`,
                  height: `${fly.size}px`,
                  ['--dx' as string]: `${fly.endX - fly.startX}px`,
                  ['--dy' as string]: `${fly.endY - fly.startY}px`,
                }}
              >
                {fly.src ? (
                  <img src={fly.src} alt="" />
                ) : (
                  <span className="fly-fallback-icon">
                    <Utensils size={20} />
                  </span>
                )}
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}