import { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';

import Brand from '../components/Brand';

import {
  Home,
  ShoppingBag,
  UserRound,
  Clock3,
  ChevronRight,
  ArrowLeft,
  Store,
  RefreshCw,
} from 'lucide-react';

import { api } from '../services/api';
import { useCart } from '../hooks/useCart';

import './CustomerLayout.scss';

// =====================================================
// TYPES
// =====================================================

type ShopStatus = 'auto' | 'open' | 'closed';

interface ShopTiming {
  day: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

interface SettingsResponse {
  success: boolean;
  settings: {
    restaurantName?: string;
    shopStatus?: ShopStatus;
    shopTimings?: ShopTiming[];
  };
}

interface ShopAvailability {
  isOpen: boolean;
  title: string;
  message: string;
  nextOpening?: string;
}

// =====================================================
// CONSTANTS
// =====================================================

const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const DEFAULT_TIMINGS: ShopTiming[] = DAYS.map((_, day) => ({
  day,
  isOpen: true,
  openTime: '09:00',
  closeTime: '22:00',
}));

// =====================================================
// IST DATE / TIME HELPERS
// =====================================================

function getISTDateParts(date: Date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value || '';

  return {
    weekday: get('weekday'),
    year: Number(get('year')),
    month: Number(get('month')),
    date: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  };
}

function parseMinutes(time?: string): number | null {
  if (!time) return null;
  const [hour, minute] = time.split(':').map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  return hour * 60 + minute;
}

function formatTime(time: string) {
  const [hour, minute] = time.split(':').map(Number);

  const date = new Date();
  date.setHours(
    Number.isFinite(hour) ? hour : 9,
    Number.isFinite(minute) ? minute : 0,
    0,
    0
  );

  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getNextOpening(timings: ShopTiming[]): string | undefined {
  const now = new Date();
  const current = getISTDateParts(now);

  const currentDay = DAYS.indexOf(current.weekday);
  if (currentDay === -1) return undefined;

  const currentMinutes = current.hour * 60 + current.minute;

  for (let offset = 0; offset < 7; offset++) {
    const day = (currentDay + offset) % 7;
    const timing = timings.find((item) => item.day === day);

    if (!timing || !timing.isOpen) {
      continue;
    }

    const openingMinutes = parseMinutes(timing.openTime);
    if (openingMinutes === null) {
      continue;
    }

    if (offset === 0 && openingMinutes <= currentMinutes) {
      continue;
    }

    if (offset === 0) {
      return `Today at ${formatTime(timing.openTime)}`;
    }

    if (offset === 1) {
      return `Tomorrow at ${formatTime(timing.openTime)}`;
    }

    return `${DAYS[day]} at ${formatTime(timing.openTime)}`;
  }

  return undefined;
}

// =====================================================
// SHOP AVAILABILITY
// =====================================================

function getShopAvailability(
  status: ShopStatus,
  timings: ShopTiming[]
): ShopAvailability {
  if (status === 'open') {
    return {
      isOpen: true,
      title: 'We are open',
      message: 'You can place your order now.',
    };
  }

  if (status === 'closed') {
    return {
      isOpen: false,
      title: 'Shop is currently closed',
      message: 'We are not accepting orders right now. Please check back later.',
    };
  }

  const current = getISTDateParts();
  const currentDay = DAYS.indexOf(current.weekday);
  const currentMinutes = current.hour * 60 + current.minute;

  const today =
    currentDay !== -1
      ? timings.find((timing) => timing.day === currentDay)
      : undefined;

  if (today?.isOpen) {
    const opening = parseMinutes(today.openTime);
    const closing = parseMinutes(today.closeTime);

    if (
      opening !== null &&
      closing !== null &&
      currentMinutes >= opening &&
      currentMinutes < closing
    ) {
      return {
        isOpen: true,
        title: 'We are open',
        message: `Open today until ${formatTime(today.closeTime)}.`,
      };
    }
  }

  const nextOpening = getNextOpening(timings);

  return {
    isOpen: false,
    title: 'Shop is currently closed',
    message: nextOpening
      ? `We will open ${nextOpening}. Ordering is unavailable right now.`
      : 'We are not accepting orders right now.',
    nextOpening,
  };
}

// =====================================================
// COMPONENT
// =====================================================

export default function CustomerLayout() {
  const loc = useLocation();
  const cart = useCart();

  const normalizedPath = loc.pathname.replace(/\/+$/, '') || '/';

  const isLogin = normalizedPath === '/login';
  const isMenu = normalizedPath === '/menu' || normalizedPath === '/';
  const isCart = normalizedPath === '/cart';
  const isFullBleed = isMenu || isLogin;

  // ===================================================
  // STATE
  // ===================================================

  const [restaurantName, setRestaurantName] = useState('SHRI HARI');
  const [shopStatus, setShopStatus] = useState<ShopStatus>('auto');
  const [shopTimings, setShopTimings] =
    useState<ShopTiming[]>(DEFAULT_TIMINGS);

  const [shopAvailability, setShopAvailability] =
    useState<ShopAvailability>({
      isOpen: true,
      title: 'Checking availability',
      message: 'Please wait while we check shop timings.',
    });

  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const prevCountRef = useRef(cart.count);

  // ===================================================
  // FETCH RESTAURANT SETTINGS
  // ===================================================

  const fetchSettings = async () => {
    try {
      const response = await api<SettingsResponse>('/settings');

      if (!response.success || !response.settings) {
        return;
      }

      const data = response.settings;

      if (data.restaurantName?.trim()) {
        setRestaurantName(data.restaurantName.trim());
      }

      const validStatus: ShopStatus =
        data.shopStatus === 'open' ||
        data.shopStatus === 'closed' ||
        data.shopStatus === 'auto'
          ? data.shopStatus
          : 'auto';

      const validTimings =
        Array.isArray(data.shopTimings) && data.shopTimings.length === 7
          ? [...data.shopTimings].sort((a, b) => a.day - b.day)
          : DEFAULT_TIMINGS;

      setShopStatus(validStatus);
      setShopTimings(validTimings);
      setShopAvailability(getShopAvailability(validStatus, validTimings));
    } catch (error) {
      console.error('Failed to load restaurant settings:', error);
    } finally {
      setSettingsLoaded(true);
    }
  };

  useEffect(() => {
    void fetchSettings();
  }, []);

  // ===================================================
  // UPDATE AVAILABILITY EVERY 30 SECONDS
  // ===================================================

  useEffect(() => {
    if (!settingsLoaded) {
      return;
    }

    const updateAvailability = () => {
      setShopAvailability(getShopAvailability(shopStatus, shopTimings));
    };

    updateAvailability();

    const timer = window.setInterval(updateAvailability, 30_000);

    return () => window.clearInterval(timer);
  }, [settingsLoaded, shopStatus, shopTimings]);

  // ===================================================
  // TABLE NUMBER
  // ===================================================

  const tableNumber =
    new URLSearchParams(loc.search).get('table') ||
    localStorage.getItem('qrTable') ||
    '2';

  // ===================================================
  // CART TOAST
  // ===================================================

  useEffect(() => {
    if (cart.count > prevCountRef.current) {
      const latestLine = cart.cart[cart.cart.length - 1];
      const itemName = latestLine?.item?.name || 'Item';

      setToastMsg(`${itemName} added to Table ${tableNumber} cart`);

      const timer = window.setTimeout(() => {
        setToastMsg('');
      }, 2100);

      prevCountRef.current = cart.count;

      return () => window.clearTimeout(timer);
    }

    prevCountRef.current = cart.count;
  }, [cart.count, cart.cart, tableNumber]);

  // ===================================================
  // CLOSED GATE: BLOCK LOGIN / NAME ENTRY & ORDERING
  // ===================================================

  const isShopClosed = settingsLoaded && !shopAvailability.isOpen;

  if (isShopClosed) {
    return (
      <div className="customer-shell is-full-bleed">
        <main className="customer-main view-animate">
          <div className="shop-closed-screen" role="alert">
            <div className="closed-screen-badge">
              <span className="closed-dot" aria-hidden="true" />
              <span>CLOSED</span>
            </div>

            <div className="closed-screen-icon">
              <Store size={34} />
            </div>

            <h1>{restaurantName}</h1>
            <h2>{shopAvailability.title}</h2>
            <p>{shopAvailability.message}</p>

            {shopAvailability.nextOpening && (
              <div className="closed-next-opening">
                <Clock3 size={16} />
                <span>Opens {shopAvailability.nextOpening}</span>
              </div>
            )}

            <button
              type="button"
              className="closed-retry-btn"
              onClick={() => void fetchSettings()}
            >
              <RefreshCw size={16} />
              <span>Check again</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ===================================================
  // NAVIGATION
  // ===================================================

  const isActive = (path: string) =>
    normalizedPath === path || normalizedPath.startsWith(`${path}/`);

  const showFloatingCart =
    !isFullBleed &&
    !isCart &&
    normalizedPath !== '/checkout' &&
    normalizedPath !== '/payment' &&
    cart.count > 0;

  // ===================================================
  // UI (SHOP OPEN)
  // ===================================================

  return (
    <div
      className={`customer-shell ${
        isFullBleed ? 'is-full-bleed' : ''
      } ${isLogin ? 'is-login-route' : ''} ${
        showFloatingCart ? 'has-floating-cart' : ''
      }`}
    >
      {/* REAL-TIME CART TOAST */}
      <div
        className={`live-toast-banner ${toastMsg ? 'visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        <span className="toast-pulse-dot" aria-hidden="true" />
        <span>{toastMsg}</span>
      </div>

      {/* CUSTOMER HEADER */}
      {!isFullBleed && (
        <header className="customer-header">
          <div className="header-left-group">
            <Link
              to="/menu"
              className="header-back-btn"
              aria-label="Back to menu"
              title="Back to menu"
            >
              <ArrowLeft size={17} strokeWidth={2.5} />
            </Link>

            <Link to="/menu" className="brand-link">
              <Brand name={restaurantName} />
            </Link>
          </div>

          <div className="header-right-group">
            <div className="table-pill">
              <span className="table-live-dot" aria-hidden="true" />
              <span>TABLE</span>
              <b>{tableNumber}</b>
            </div>
          </div>
        </header>
      )}

      {/* MAIN ROUTE OUTLET */}
      <main key={normalizedPath} className="customer-main view-animate">
        <Outlet />
      </main>

      {/* FLOATING CART */}
      {showFloatingCart && (
        <div className="floating-cart-dock">
          <Link to="/cart" className="floating-cart-pill">
            <div className="float-left">
              <span key={cart.count} className="float-badge">
                {cart.count}
              </span>

              <div className="float-meta">
                <small>
                  {cart.count} {cart.count === 1 ? 'ITEM' : 'ITEMS'} • TABLE{' '}
                  {tableNumber}
                </small>

                <strong>₹{cart.total.toFixed(2)}</strong>
              </div>
            </div>

            <span className="float-cta">
              View Cart
              <ChevronRight size={15} strokeWidth={2.8} />
            </span>
          </Link>
        </div>
      )}

      {/* BOTTOM NAVIGATION */}
      {!isLogin && (
        <nav className="mobile-nav" aria-label="Customer navigation">
          <Link to="/menu" className={isActive('/menu') ? 'active' : ''}>
            <Home size={20} strokeWidth={isActive('/menu') ? 2.6 : 2} />
            <span>Menu</span>
          </Link>

          <Link
            to="/history"
            className={isActive('/history') ? 'active' : ''}
          >
            <Clock3 size={20} strokeWidth={isActive('/history') ? 2.6 : 2} />
            <span>Orders</span>
          </Link>

          <Link to="/cart" className={isActive('/cart') ? 'active' : ''}>
            <span className="nav-icon-wrap">
              <ShoppingBag
                size={20}
                strokeWidth={isActive('/cart') ? 2.6 : 2}
              />

              {cart.count > 0 && (
                <b key={cart.count} className="nav-cart-badge">
                  {cart.count}
                </b>
              )}
            </span>

            <span>Cart</span>
          </Link>

          <Link
            to="/profile"
            className={isActive('/profile') ? 'active' : ''}
          >
            <UserRound
              size={20}
              strokeWidth={isActive('/profile') ? 2.6 : 2}
            />
            <span>Profile</span>
          </Link>
        </nav>
      )}
    </div>
  );
}