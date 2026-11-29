// CustomerLayout.tsx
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
} from 'lucide-react';
import { api } from '../services/api';
import { useCart } from '../hooks/useCart';

import './CustomerLayout.scss';

interface SettingsResponse {
  success: boolean;
  settings: {
    restaurantName?: string;
  };
}

export default function CustomerLayout() {
  const loc = useLocation();
  const cart = useCart();

  const normalizedPath = loc.pathname.replace(/\/+$/, '') || '/';
  const isLogin = normalizedPath === '/login';
  const isMenu = normalizedPath === '/menu' || normalizedPath === '/';
  const isCart = normalizedPath === '/cart';
  const isFullBleed = isMenu || isLogin;

  const [restaurantName, setRestaurantName] = useState('SHRI HARI');
  const [toastMsg, setToastMsg] = useState('');
  const prevCountRef = useRef(cart.count);

  useEffect(() => {
    let active = true;

    const fetchSettings = async () => {
      try {
        const response = await api<SettingsResponse>('/settings');

        if (active && response.settings?.restaurantName?.trim()) {
          setRestaurantName(response.settings.restaurantName.trim());
        }
      } catch (error) {
        console.error('Failed to load restaurant settings:', error);
      }
    };

    fetchSettings();

    return () => {
      active = false;
    };
  }, []);

  const tableNumber =
    new URLSearchParams(loc.search).get('table') ||
    localStorage.getItem('qrTable') ||
    '2';

  // Real-time toast feedback whenever cart item count increases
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

  const isActive = (path: string) =>
    normalizedPath === path || normalizedPath.startsWith(`${path}/`);

  const showFloatingCart =
    !isFullBleed &&
    !isCart &&
    normalizedPath !== '/checkout' &&
    normalizedPath !== '/payment' &&
    cart.count > 0;

  return (
    <div
      className={`customer-shell ${isFullBleed ? 'is-full-bleed' : ''} ${
        isLogin ? 'is-login-route' : ''
      } ${showFloatingCart ? 'has-floating-cart' : ''}`}
    >
      {/* REAL-TIME SLIDE-DOWN TOAST BANNER */}
      <div
        className={`live-toast-banner ${toastMsg ? 'visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        <span className="toast-pulse-dot" aria-hidden="true" />
        <span>{toastMsg}</span>
      </div>

      {/* CLEAN FROSTED APP HEADER (SECONDARY PAGES) */}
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

      {/* MAIN ROUTE OUTLET WITH SMOOTH ENTRANCE TRANSITION */}
      <main key={normalizedPath} className="customer-main view-animate">
        <Outlet />
      </main>

      {/* FLOATING BLINKIT GREEN CART BAR */}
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

      {/* BOTTOM NAVIGATION BAR */}
      {!isLogin && (
        <nav className="mobile-nav" aria-label="Customer navigation">
          <Link to="/menu" className={isActive('/menu') ? 'active' : ''}>
            <Home size={20} strokeWidth={isActive('/menu') ? 2.6 : 2} />
            <span>Menu</span>
          </Link>

          <Link to="/history" className={isActive('/history') ? 'active' : ''}>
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

          <Link to="/profile" className={isActive('/profile') ? 'active' : ''}>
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