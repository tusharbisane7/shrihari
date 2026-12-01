
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import {
  Outlet,
  NavLink,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import Brand from '../components/Brand';
import { api } from '../services/api';

import {
  LayoutDashboard,
  Utensils,
  ClipboardList,
  Kanban,
  ChartNoAxesCombined,
  QrCode,
  Wifi,
  Printer,
  Settings,
  Menu as MenuIcon,
  X,
  ChevronRight,
  Store,
  ShoppingBag,
  Volume2,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  LogOut,
  LockKeyhole,
  Eye,
  EyeOff,
  LoaderCircle,
  Zap,
  TicketPercent,
  Users,
} from 'lucide-react';

import './AdminLayout.scss';

// =====================================================
// CONFIG
// =====================================================

const API_URL = (
  import.meta.env.VITE_API_URL ||
  'https://shrihari-q74s.onrender.com/api'
).replace(/\/+$/, '');

const ADMIN_TOKEN_KEY = 'qrDineAdminToken';

// =====================================================
// TYPES
// =====================================================

interface SettingsResponse {
  success: boolean;
  settings: {
    restaurantName?: string;
  };
}

interface LoginResponse {
  success: boolean;
  token: string;
  expiresIn: number;
  message?: string;
}

interface VerifyResponse {
  success: boolean;
  authenticated: boolean;
}

interface OrderItem {
  name: string;
  size?: string;
  quantity?: number;
  qty?: number;
  unitPrice?: number;
}

interface Order {
  _id: string;
  orderNumber: string;
  customerName: string;
  tableNumber: string;
  items: OrderItem[];
  total: number;
  status: string;
  paymentStatus?: string;
  createdAt?: string;
}

type AuthStatus =
  | 'checking'
  | 'authenticated'
  | 'unauthenticated';

// =====================================================
// NAVIGATION
// =====================================================

const links = [
  ['/admin', 'Overview', LayoutDashboard],
  ['/admin/menu', 'Menu', Utensils],
  ['/admin/orders', 'Orders', ClipboardList],
  ['/admin/tracking', 'Kitchen board', Kanban],
  ['/admin/sessions', 'Customer Sessions', Users],
  ['/admin/coupons', 'Coupons & Offers', TicketPercent],
  ['/admin/reports', 'Reports', ChartNoAxesCombined],
  ['/admin/tables', 'Tables & QR', QrCode],
  ['/admin/wifi', 'Wi-Fi', Wifi],
  ['/admin/printer', 'Printer', Printer],
  ['/admin/settings', 'Settings', Settings],
] as const;

const mobilePrimaryLinks = [
  ['/admin', 'Overview', LayoutDashboard],
  ['/admin/orders', 'Orders', ClipboardList],
  ['/admin/tracking', 'Kitchen', Kanban],
  ['/admin/sessions', 'Sessions', Users],
  ['/admin/menu', 'Menu', Utensils],
  ['/admin/coupons', 'Coupons', TicketPercent],
] as const;

// =====================================================
// ADMIN API HELPER
// =====================================================

async function adminFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);

  headers.set('X-Admin-Token', token);

  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(
    `${API_URL}${path.startsWith('/') ? path : `/${path}`}`,
    {
      ...init,
      headers,
    }
  );

  const data = await response.json().catch(() => ({
    message: 'Request failed',
  }));

  if (!response.ok) {
    throw new Error(
      data.message || `Request failed (${response.status})`
    );
  }

  return data as T;
}

// =====================================================
// GENERAL HELPERS
// =====================================================

function normalize(value?: string) {
  return String(value || '').trim().toLowerCase();
}

function getQuantity(item: OrderItem) {
  return Number(item.quantity || item.qty || 1);
}

function formatCurrency(value: number) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;
}

function formatOrderTime(date?: string) {
  if (!date) return 'Time unavailable';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return 'Time unavailable';
  }

  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getPaymentLabel(status?: string) {
  const value = normalize(status);

  if (
    [
      'received',
      'paid',
      'verified',
      'success',
      'successful',
    ].includes(value)
  ) {
    return 'Paid';
  }

  if (value === 'refunded') return 'Refunded';
  if (value === 'failed') return 'Failed';
  if (value === 'verification') {
    return 'Awaiting verification';
  }

  return 'Not paid';
}

function getPaymentType(status?: string) {
  const value = normalize(status);

  if (
    [
      'received',
      'paid',
      'verified',
      'success',
      'successful',
    ].includes(value)
  ) {
    return 'received';
  }

  if (['failed', 'refunded'].includes(value)) {
    return 'failed';
  }

  return 'pending';
}

// =====================================================
// MARATHI ANNOUNCEMENT HELPERS
// =====================================================

function getMarathiTableNumber(tableNumber?: string) {
  const value = String(tableNumber || '1').trim();
  const digits = value.match(/\d+/g)?.join('');

  if (digits) {
    return digits.replace(/\d/g, (digit) => {
      return '०१२३४५६७८९'[Number(digit)];
    });
  }

  return value;
}

function getMarathiAnnouncement(tableNumber?: string) {
  const table = getMarathiTableNumber(tableNumber);

  return `टेबल नंबर ${table} वरून नवीन ऑर्डर आली आहे.`;
}

// =====================================================
// SHARED VYNTARA FOOTER
// =====================================================

function VyntaraFooter({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <footer
      className={`admin-vyntara-footer ${
        compact ? 'is-compact' : ''
      }`}
    >
      <div className="vyntara-footer-line">
        <span />
        <small>POWERED BY</small>
        <span />
      </div>

      <a
        href="https://vyntaralabs.tech"
        target="_blank"
        rel="noopener noreferrer"
        className="vyntara-footer-link"
        aria-label="Visit Vyntara Technologies website"
      >
        <span className="vyntara-footer-mark">V</span>

        <span className="vyntara-footer-text">
          <strong>VYNTARA TECHNOLOGIES</strong>
          <small>vyntaralabs.tech</small>
        </span>

        <ArrowUpRight
          size={15}
          className="vyntara-footer-arrow"
        />
      </a>
    </footer>
  );
}

// =====================================================
// ADMIN LAYOUT - AUTHENTICATION GATE
// =====================================================

export default function AdminLayout() {
  const [authStatus, setAuthStatus] =
    useState<AuthStatus>('checking');

  const [adminToken, setAdminToken] = useState('');

  // VERIFY SAVED ADMIN SESSION

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      const savedToken = localStorage.getItem(
        ADMIN_TOKEN_KEY
      );

      if (!savedToken) {
        if (active) {
          setAuthStatus('unauthenticated');
        }

        return;
      }

      try {
        const response = await adminFetch<VerifyResponse>(
          '/admin-auth/verify',
          savedToken
        );

        if (
          active &&
          response.success &&
          response.authenticated
        ) {
          setAdminToken(savedToken);
          setAuthStatus('authenticated');
        } else {
          localStorage.removeItem(ADMIN_TOKEN_KEY);

          if (active) {
            setAdminToken('');
            setAuthStatus('unauthenticated');
          }
        }
      } catch (error) {
        console.error(
          'Admin session verification failed:',
          error
        );

        localStorage.removeItem(ADMIN_TOKEN_KEY);

        if (active) {
          setAdminToken('');
          setAuthStatus('unauthenticated');
        }
      }
    };

    void verifySession();

    return () => {
      active = false;
    };
  }, []);

  // LOGIN

  const handleLogin = async (password: string) => {
    const response = await fetch(
      `${API_URL}/admin-auth/login`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      }
    );

    const data = await response.json().catch(() => ({
      message: 'Unable to login',
    }));

    if (!response.ok) {
      throw new Error(
        data.message || 'Incorrect password'
      );
    }

    const result = data as LoginResponse;

    if (!result.success || !result.token) {
      throw new Error('Invalid login response');
    }

    localStorage.setItem(
      ADMIN_TOKEN_KEY,
      result.token
    );

    setAdminToken(result.token);
    setAuthStatus('authenticated');
  };

  // LOGOUT

  const handleLogout = useCallback(() => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);

    setAdminToken('');
    setAuthStatus('unauthenticated');
  }, []);

  // AUTH LOADING

  if (authStatus === 'checking') {
    return (
      <div className="admin-auth-loading">
        <div className="auth-loading-badge">
          <LoaderCircle
            size={28}
            className="admin-auth-spinner"
          />
        </div>

        <strong>SHRI HARI ADMIN</strong>
        <p>Verifying administrator session...</p>
      </div>
    );
  }

  // LOGIN

  if (authStatus === 'unauthenticated') {
    return <AdminLogin onLogin={handleLogin} />;
  }

  return (
    <AdminWorkspace
      token={adminToken}
      onLogout={handleLogout}
    />
  );
}

// =====================================================
// ADMIN LOGIN SCREEN
// =====================================================

function AdminLogin({
  onLogin,
}: {
  onLogin: (password: string) => Promise<void>;
}) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!password.trim()) {
      setError('Please enter the admin password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await onLogin(password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to login. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-auth-screen">
      <div className="admin-auth-card">
        <div className="admin-auth-hero">
          <div
            className="auth-hero-pattern"
            aria-hidden="true"
          />

          <div className="admin-auth-brand">
            <div className="admin-auth-brand-icon">
              <LockKeyhole size={22} />
            </div>

            <span className="auth-live-pill">
              <i aria-hidden="true" />
              SECURE ADMIN PORTAL
            </span>
          </div>

          <div className="admin-auth-heading">
            <h1>SHRI HARI Control</h1>

            <p>
              Sign in with your owner password to manage live
              orders, kitchen board & menu.
            </p>
          </div>
        </div>

        <form
          className="admin-auth-form"
          onSubmit={handleSubmit}
        >
          <label htmlFor="admin-password">
            Admin password
          </label>

          <div className="admin-password-field">
            <LockKeyhole
              size={17}
              className="field-prefix-icon"
            />

            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError('');
              }}
              placeholder="Enter administrator password"
              autoComplete="current-password"
              autoFocus
              disabled={loading}
            />

            <button
              type="button"
              className="admin-password-toggle"
              onClick={() =>
                setShowPassword((value) => !value)
              }
              aria-label={
                showPassword
                  ? 'Hide password'
                  : 'Show password'
              }
            >
              {showPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          {error && (
            <div
              className="admin-auth-error"
              role="alert"
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="admin-auth-submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle
                  size={18}
                  className="admin-auth-spinner"
                />
                Verifying session...
              </>
            ) : (
              <>
                <span>Unlock dashboard</span>
                <ArrowUpRight
                  size={18}
                  strokeWidth={2.5}
                />
              </>
            )}
          </button>

          <div className="admin-auth-security">
            <Zap size={14} />
            <span>
              Real-time order alerts & Marathi voice enabled
            </span>
          </div>
        </form>
      </div>

      <VyntaraFooter compact />
    </main>
  );
}

// =====================================================
// AUTHENTICATED ADMIN WORKSPACE
// =====================================================

function AdminWorkspace({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [restaurantName, setRestaurantName] =
    useState('SHRI HARI');

  const [alertQueue, setAlertQueue] = useState<Order[]>([]);

  const location = useLocation();
  const navigate = useNavigate();

  const audioContext = useRef<AudioContext | null>(null);

  const knownOrderIds = useRef<Set<string>>(new Set());
  const initialLoadComplete = useRef(false);
  const requestInProgress = useRef(false);
  const playedOrderIds = useRef<Set<string>>(new Set());

  const speechTimer = useRef<number | null>(null);

  const activeOrder = alertQueue[0] || null;

  // INVALID / EXPIRED SESSION

  useEffect(() => {
    const handleUnauthorized = () => {
      onLogout();
    };

    window.addEventListener(
      'qrDineAdminUnauthorized',
      handleUnauthorized
    );

    return () => {
      window.removeEventListener(
        'qrDineAdminUnauthorized',
        handleUnauthorized
      );
    };
  }, [onLogout]);

  // RESTAURANT SETTINGS

  useEffect(() => {
    let active = true;

    const fetchSettings = async () => {
      try {
        const response =
          await api<SettingsResponse>('/settings');

        if (
          active &&
          response.settings?.restaurantName?.trim()
        ) {
          setRestaurantName(
            response.settings.restaurantName.trim()
          );
        }
      } catch (error) {
        console.error(
          'Failed to load restaurant settings:',
          error
        );
      }
    };

    void fetchSettings();

    return () => {
      active = false;
    };
  }, []);

  // UNLOCK AUDIO

  const unlockAudio = useCallback(async () => {
    try {
      if (!audioContext.current) {
        const AudioContextClass =
          window.AudioContext ||
          (
            window as typeof window & {
              webkitAudioContext?: typeof AudioContext;
            }
          ).webkitAudioContext;

        if (!AudioContextClass) return;

        audioContext.current = new AudioContextClass();
      }

      if (audioContext.current.state === 'suspended') {
        await audioContext.current.resume();
      }
    } catch (error) {
      console.error(
        'Audio initialization failed:',
        error
      );
    }
  }, []);

  useEffect(() => {
    const handleFirstInteraction = () => {
      void unlockAudio();
    };

    document.addEventListener(
      'pointerdown',
      handleFirstInteraction
    );

    document.addEventListener(
      'keydown',
      handleFirstInteraction
    );

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleFirstInteraction
      );

      document.removeEventListener(
        'keydown',
        handleFirstInteraction
      );
    };
  }, [unlockAudio]);

  // ORDER ALERT MELODY

  const playOrderSound = useCallback(() => {
    const context = audioContext.current;

    if (!context || context.state !== 'running') {
      return;
    }

    const notes = [
      { frequency: 880, delay: 0 },
      { frequency: 1174, delay: 0.28 },
      { frequency: 1396, delay: 0.56 },
    ];

    notes.forEach(({ frequency, delay }) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      const startTime = context.currentTime + delay;
      const duration = 0.24;

      oscillator.type = 'sine';

      oscillator.frequency.setValueAtTime(
        frequency,
        startTime
      );

      gain.gain.setValueAtTime(0.0001, startTime);

      gain.gain.exponentialRampToValueAtTime(
        0.18,
        startTime + 0.025
      );

      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        startTime + duration
      );

      oscillator.connect(gain);
      gain.connect(context.destination);

      oscillator.start(startTime);
      oscillator.stop(startTime + duration + 0.03);
    });
  }, []);

  // MARATHI VOICE ANNOUNCEMENT

  const speakMarathiAnnouncement = useCallback(
    (order: Order) => {
      if (!('speechSynthesis' in window)) {
        console.warn(
          'Speech synthesis is not supported by this browser.'
        );

        return;
      }

      window.speechSynthesis.cancel();

      const message = getMarathiAnnouncement(
        order.tableNumber
      );

      const utterance =
        new SpeechSynthesisUtterance(message);

      utterance.lang = 'mr-IN';
      utterance.rate = 0.88;
      utterance.pitch = 1;
      utterance.volume = 1;

      const voices =
        window.speechSynthesis.getVoices();

      const marathiVoice = voices.find(
        (voice) =>
          voice.lang.toLowerCase() === 'mr-in' ||
          voice.lang.toLowerCase().startsWith('mr')
      );

      const hindiVoice = voices.find(
        (voice) =>
          voice.lang.toLowerCase() === 'hi-in'
      );

      if (marathiVoice) {
        utterance.voice = marathiVoice;
      } else if (hindiVoice) {
        utterance.voice = hindiVoice;
      }

      window.speechSynthesis.speak(utterance);
    },
    []
  );

  // PLAY ALERT FOR CURRENT ORDER

  useEffect(() => {
    if (
      !activeOrder ||
      playedOrderIds.current.has(activeOrder._id)
    ) {
      return;
    }

    playedOrderIds.current.add(activeOrder._id);

    playOrderSound();

    if (speechTimer.current !== null) {
      window.clearTimeout(speechTimer.current);
    }

    speechTimer.current = window.setTimeout(() => {
      speakMarathiAnnouncement(activeOrder);
    }, 1050);

    return () => {
      if (speechTimer.current !== null) {
        window.clearTimeout(speechTimer.current);
        speechTimer.current = null;
      }
    };
  }, [
    activeOrder,
    playOrderSound,
    speakMarathiAnnouncement,
  ]);

  // GLOBAL ORDER DETECTION

  const loadGlobalOrders = useCallback(async () => {
    if (requestInProgress.current) return;

    requestInProgress.current = true;

    try {
      const data = await adminFetch<Order[]>(
        '/orders',
        token
      );

      const latestOrders = Array.isArray(data)
        ? [...data].sort((a, b) => {
            return (
              new Date(a.createdAt || 0).getTime() -
              new Date(b.createdAt || 0).getTime()
            );
          })
        : [];

      if (!initialLoadComplete.current) {
        knownOrderIds.current = new Set(
          latestOrders
            .map((order) => order._id)
            .filter(Boolean)
        );

        initialLoadComplete.current = true;
        return;
      }

      const newOrders = latestOrders.filter(
        (order) =>
          order._id &&
          !knownOrderIds.current.has(order._id)
      );

      latestOrders.forEach((order) => {
        if (order._id) {
          knownOrderIds.current.add(order._id);
        }
      });

      if (newOrders.length > 0) {
        setAlertQueue((previous) => {
          const existingIds = new Set(
            previous.map((order) => order._id)
          );

          const uniqueNewOrders = newOrders.filter(
            (order) => !existingIds.has(order._id)
          );

          return [
            ...previous,
            ...uniqueNewOrders,
          ];
        });
      }
    } catch (error) {
      console.error(
        'Global order listener failed:',
        error
      );

      if (
        error instanceof Error &&
        /admin session|authentication|token/i.test(
          error.message
        )
      ) {
        onLogout();
      }
    } finally {
      requestInProgress.current = false;
    }
  }, [token, onLogout]);

  // START GLOBAL LISTENER

  useEffect(() => {
    let active = true;

    const startListener = async () => {
      if (!active) return;
      await loadGlobalOrders();
    };

    void startListener();

    const interval = window.setInterval(() => {
      if (active) {
        void loadGlobalOrders();
      }
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [loadGlobalOrders]);

  // DISMISS ALERT

  const dismissOrderAlert = () => {
    setAlertQueue((previous) => previous.slice(1));
  };

  // SIDEBAR

  const currentPage =
    links.find(([to]) =>
      to === '/admin'
        ? location.pathname === '/admin'
        : location.pathname.startsWith(to)
    )?.[1] || 'Overview';

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  // CLEANUP

  useEffect(() => {
    return () => {
      if (speechTimer.current !== null) {
        window.clearTimeout(speechTimer.current);
      }

      window.speechSynthesis?.cancel();
      void audioContext.current?.close();
    };
  }, []);

  // RENDER

  return (
    <div className="admin-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-overlay"
          aria-label="Close navigation"
          onClick={closeSidebar}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`sidebar ${
          sidebarOpen ? 'sidebar-open' : ''
        }`}
      >
        <div className="admin-sidebar-brand">
          <div className="sidebar-brand-wrap">
            <Brand name={restaurantName} />

            <span className="sidebar-live-badge">
              <i aria-hidden="true" />
              LIVE
            </span>
          </div>

          <button
            type="button"
            className="sidebar-close"
            aria-label="Close sidebar"
            onClick={closeSidebar}
          >
            <X size={19} />
          </button>
        </div>

        <div className="side-label">WORKSPACE</div>

        <nav
          className="admin-navigation"
          aria-label="Admin sidebar"
        >
          {links.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin'}
              onClick={closeSidebar}
              className={({ isActive }) =>
                `admin-nav-link ${
                  isActive ? 'active' : ''
                }`
              }
            >
              <span className="nav-icon-box">
                <Icon size={18} strokeWidth={2.1} />
              </span>

              <span className="nav-label-text">
                {label}
              </span>

              <ChevronRight
                size={15}
                className="nav-chevron"
              />
            </NavLink>
          ))}
        </nav>

        {/* SIDEBAR BOTTOM */}

        <div className="admin-sidebar-bottom">
          <div className="sidebar-restaurant-card">
            <div className="sidebar-restaurant-icon">
              <Store size={17} />
            </div>

            <div>
              <b>{restaurantName}</b>
              <small>Live POS & Kitchen Sync</small>
            </div>
          </div>

          <div className="side-footer">
            <span className="avatar">AD</span>

            <div className="admin-profile-info">
              <b>Restaurant Admin</b>
              <small>Owner session active</small>
            </div>

            <span
              className="admin-profile-status"
              title="Online"
            />
          </div>

          <button
            type="button"
            className="admin-logout-button"
            onClick={onLogout}
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-toggle"
              aria-label="Open navigation"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
            >
              <MenuIcon size={20} />
            </button>

            <div className="admin-breadcrumb">
              <span className="crumb-brand">
                {restaurantName}
              </span>

              <ChevronRight
                size={14}
                className="crumb-sep"
              />

              <b>{currentPage}</b>
            </div>
          </div>

          <div className="admin-topbar-right">
            {alertQueue.length > 0 && (
              <span className="topbar-alert-pill">
                <i aria-hidden="true" />
                {alertQueue.length} New
              </span>
            )}

            <div className="admin-workspace-status">
              <span className="live-indicator" />
              <span>Live sync</span>
            </div>

            <button
              type="button"
              className="admin-topbar-avatar"
              title="Logout"
              onClick={onLogout}
            >
              AD
            </button>
          </div>
        </header>

        {/* ROUTE CONTENT */}

        <div
          key={location.pathname}
          className="admin-content"
        >
          <Outlet />
        </div>

        <VyntaraFooter />
      </main>

      {/* MOBILE BOTTOM NAVIGATION */}

      <nav
        className="admin-mobile-dock"
        aria-label="Quick admin navigation"
      >
        {mobilePrimaryLinks.map(
          ([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin'}
              onClick={closeSidebar}
              className={({ isActive }) =>
                `admin-dock-link ${
                  isActive ? 'active' : ''
                }`
              }
            >
              <Icon size={19} strokeWidth={2.2} />
              <span>{label}</span>
            </NavLink>
          )
        )}
      </nav>

      {/* GLOBAL NEW ORDER ALERT */}

      {activeOrder && (
        <div className="global-order-overlay">
          <section
            className="global-order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="global-order-title"
          >
            <div className="global-order-header">
              <div className="global-order-icon">
                <span
                  className="order-beacon-ring"
                  aria-hidden="true"
                />
                <ShoppingBag size={24} />
              </div>

              <div className="global-order-live">
                <span />
                LIVE ORDER ALERT
              </div>

              <span className="global-order-queue">
                {alertQueue.length > 1
                  ? `+${alertQueue.length - 1} waiting`
                  : 'New arrival'}
              </span>
            </div>

            <div className="global-order-announcement">
              <span className="global-order-eyebrow">
                NEW ORDER RECEIVED
              </span>

              <h2 id="global-order-title">
                नवीन ऑर्डर आली आहे!
              </h2>

              <div className="global-order-table">
                <span>टेबल नंबर</span>
                <strong>
                  {getMarathiTableNumber(
                    activeOrder.tableNumber
                  )}
                </strong>
              </div>

              <p>
                {getMarathiAnnouncement(
                  activeOrder.tableNumber
                )}
              </p>
            </div>

            <div className="global-order-summary">
              <div>
                <small>ORDER NUMBER</small>
                <strong>
                  {activeOrder.orderNumber}
                </strong>
              </div>

              <div>
                <small>ORDER TOTAL</small>
                <strong>
                  {formatCurrency(activeOrder.total)}
                </strong>
              </div>
            </div>

            <div className="global-order-customer">
              <div>
                <span>Customer</span>
                <strong>
                  {activeOrder.customerName || 'Customer'}
                </strong>
              </div>

              <div>
                <span>Table</span>
                <strong>
                  Table {activeOrder.tableNumber}
                </strong>
              </div>

              <div>
                <span>Order time</span>
                <strong>
                  {formatOrderTime(
                    activeOrder.createdAt
                  )}
                </strong>
              </div>
            </div>

            <div className="global-order-items">
              <div className="global-order-items-heading">
                <strong>Order items</strong>
                <span>
                  {activeOrder.items?.length || 0} items
                </span>
              </div>

              {activeOrder.items?.length ? (
                activeOrder.items.map((item, index) => (
                  <div
                    className="global-order-item"
                    key={`${activeOrder._id}-${index}`}
                  >
                    <div>
                      <strong>{item.name}</strong>

                      <small>
                        {item.size || 'Full'} · Qty{' '}
                        {getQuantity(item)}
                      </small>
                    </div>

                    <span>
                      {item.unitPrice !== undefined
                        ? formatCurrency(
                            Number(item.unitPrice) *
                              getQuantity(item)
                          )
                        : `Qty ${getQuantity(item)}`}
                    </span>
                  </div>
                ))
              ) : (
                <p className="global-order-no-items">
                  Item details unavailable.
                </p>
              )}
            </div>

            <div
              className={`global-order-payment ${getPaymentType(
                activeOrder.paymentStatus
              )}`}
            >
              {getPaymentType(
                activeOrder.paymentStatus
              ) === 'received' ? (
                <CheckCircle2 size={17} />
              ) : (
                <AlertCircle size={17} />
              )}

              <span>
                Payment:{' '}
                {getPaymentLabel(
                  activeOrder.paymentStatus
                )}
              </span>
            </div>

            <div className="global-order-total">
              <span>Total payable</span>
              <strong>
                {formatCurrency(activeOrder.total)}
              </strong>
            </div>

            <div className="global-order-actions">
              <button
                type="button"
                className="global-order-dismiss"
                onClick={dismissOrderAlert}
              >
                Dismiss
              </button>

              <button
                type="button"
                className="global-order-next"
                onClick={() => {
                  dismissOrderAlert();
                  navigate('/admin/orders');
                }}
              >
                <span>Manage orders</span>
                <ArrowUpRight
                  size={17}
                  strokeWidth={2.5}
                />
              </button>
            </div>

            <div className="global-order-audio-status">
              <Volume2
                size={15}
                className="voice-wave-icon"
              />
              <span>
                Marathi voice announcement enabled
              </span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
