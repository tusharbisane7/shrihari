
import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';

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
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
} from 'lucide-react';

import './AdminLayout.scss';

// =====================================================
// TYPES
// =====================================================

interface SettingsResponse {
  success: boolean;
  settings: {
    restaurantName?: string;
  };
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

// =====================================================
// NAVIGATION
// =====================================================

const links = [
  ['/admin', 'Overview', LayoutDashboard],
  ['/admin/menu', 'Menu', Utensils],
  ['/admin/orders', 'Orders', ClipboardList],
  ['/admin/tracking', 'Kitchen board', Kanban],
  ['/admin/reports', 'Reports', ChartNoAxesCombined],
  ['/admin/tables', 'Tables & QR', QrCode],
  ['/admin/wifi', 'Wi-Fi', Wifi],
  ['/admin/printer', 'Printer', Printer],
  ['/admin/settings', 'Settings', Settings],
] as const;

// =====================================================
// HELPERS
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
    ['received', 'paid', 'verified', 'success', 'successful'].includes(value)
  ) {
    return 'Paid';
  }

  if (value === 'refunded') return 'Refunded';
  if (value === 'failed') return 'Failed';
  if (value === 'verification') return 'Awaiting verification';

  return 'Not paid';
}

function getPaymentType(status?: string) {
  const value = normalize(status);

  if (
    ['received', 'paid', 'verified', 'success', 'successful'].includes(value)
  ) {
    return 'received';
  }

  if (['failed', 'refunded'].includes(value)) {
    return 'failed';
  }

  return 'pending';
}

// Convert table number into Marathi digits.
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
// COMPONENT
// =====================================================

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [restaurantName, setRestaurantName] = useState('QR Dine');

  // Global incoming order queue
  const [alertQueue, setAlertQueue] = useState<Order[]>([]);

  const location = useLocation();

  // Audio
  const audioContext = useRef<AudioContext | null>(null);

  // Prevent duplicate order alerts
  const knownOrderIds = useRef<Set<string>>(new Set());
  const initialLoadComplete = useRef(false);
  const requestInProgress = useRef(false);
  const playedOrderIds = useRef<Set<string>>(new Set());

  // Speech timer
  const speechTimer = useRef<number | null>(null);

  const activeOrder = alertQueue[0] || null;

  // ===================================================
  // RESTAURANT SETTINGS
  // ===================================================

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

  // ===================================================
  // UNLOCK AUDIO AFTER ADMIN INTERACTION
  // ===================================================

  const unlockAudio = useCallback(async () => {
    try {
      if (!audioContext.current) {
        const AudioContextClass =
          window.AudioContext ||
          (window as typeof window & {
            webkitAudioContext?: typeof AudioContext;
          }).webkitAudioContext;

        if (!AudioContextClass) return;

        audioContext.current = new AudioContextClass();
      }

      if (audioContext.current.state === 'suspended') {
        await audioContext.current.resume();
      }
    } catch (error) {
      console.error('Audio initialization failed:', error);
    }
  }, []);

  useEffect(() => {
    const handleFirstInteraction = () => {
      void unlockAudio();
    };

    document.addEventListener('pointerdown', handleFirstInteraction);
    document.addEventListener('keydown', handleFirstInteraction);

    return () => {
      document.removeEventListener('pointerdown', handleFirstInteraction);
      document.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [unlockAudio]);

  // ===================================================
  // ORDER ALERT MELODY
  // ===================================================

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
      oscillator.frequency.setValueAtTime(frequency, startTime);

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

  // ===================================================
  // MARATHI VOICE ANNOUNCEMENT
  // ===================================================

  const speakMarathiAnnouncement = useCallback((order: Order) => {
    if (!('speechSynthesis' in window)) {
      console.warn('Speech synthesis is not supported by this browser.');
      return;
    }

    window.speechSynthesis.cancel();

    const message = getMarathiAnnouncement(order.tableNumber);
    const utterance = new SpeechSynthesisUtterance(message);

    utterance.lang = 'mr-IN';
    utterance.rate = 0.88;
    utterance.pitch = 1;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();

    const marathiVoice = voices.find(
      (voice) =>
        voice.lang.toLowerCase() === 'mr-in' ||
        voice.lang.toLowerCase().startsWith('mr')
    );

    const hindiVoice = voices.find(
      (voice) => voice.lang.toLowerCase() === 'hi-in'
    );

    if (marathiVoice) {
      utterance.voice = marathiVoice;
    } else if (hindiVoice) {
      utterance.voice = hindiVoice;
    }

    window.speechSynthesis.speak(utterance);
  }, []);

  // ===================================================
  // PLAY ALERT FOR CURRENT ORDER
  // ===================================================

  useEffect(() => {
    if (!activeOrder || playedOrderIds.current.has(activeOrder._id)) {
      return;
    }

    playedOrderIds.current.add(activeOrder._id);

    playOrderSound();

    if (speechTimer.current !== null) {
      window.clearTimeout(speechTimer.current);
    }

    // Speak after the alert melody.
    speechTimer.current = window.setTimeout(() => {
      speakMarathiAnnouncement(activeOrder);
    }, 1050);

    return () => {
      if (speechTimer.current !== null) {
        window.clearTimeout(speechTimer.current);
        speechTimer.current = null;
      }
    };
  }, [activeOrder, playOrderSound, speakMarathiAnnouncement]);

  // ===================================================
  // GLOBAL ORDER DETECTION
  // ===================================================

  const loadGlobalOrders = useCallback(async () => {
    if (requestInProgress.current) return;

    requestInProgress.current = true;

    try {
      const data = await api<Order[]>('/orders');

      const latestOrders = Array.isArray(data)
        ? [...data].sort((a, b) => {
            return (
              new Date(a.createdAt || 0).getTime() -
              new Date(b.createdAt || 0).getTime()
            );
          })
        : [];

      // First request only registers existing orders.
      if (!initialLoadComplete.current) {
        knownOrderIds.current = new Set(
          latestOrders.map((order) => order._id).filter(Boolean)
        );

        initialLoadComplete.current = true;
        return;
      }

      const newOrders = latestOrders.filter(
        (order) =>
          order._id && !knownOrderIds.current.has(order._id)
      );

      // Register every detected order immediately.
      latestOrders.forEach((order) => {
        if (order._id) {
          knownOrderIds.current.add(order._id);
        }
      });

      if (newOrders.length > 0) {
        setAlertQueue((previous) => {
          const existingIds = new Set(previous.map((order) => order._id));

          const uniqueNewOrders = newOrders.filter(
            (order) => !existingIds.has(order._id)
          );

          return [...previous, ...uniqueNewOrders];
        });
      }
    } catch (error) {
      console.error('Global order listener failed:', error);
    } finally {
      requestInProgress.current = false;
    }
  }, []);

  // ===================================================
  // START GLOBAL LISTENER
  // ===================================================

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

  // ===================================================
  // CLOSE CURRENT ALERT / PROCESS NEXT
  // ===================================================

  const dismissOrderAlert = () => {
    setAlertQueue((previous) => previous.slice(1));
  };

  // ===================================================
  // SIDEBAR
  // ===================================================

  const currentPage =
    links.find(([to]) =>
      to === '/admin'
        ? location.pathname === '/admin'
        : location.pathname.startsWith(to)
    )?.[1] || 'Overview';

  const closeSidebar = () => setSidebarOpen(false);

  // ===================================================
  // CLEANUP
  // ===================================================

  useEffect(() => {
    return () => {
      if (speechTimer.current !== null) {
        window.clearTimeout(speechTimer.current);
      }

      window.speechSynthesis?.cancel();
      void audioContext.current?.close();
    };
  }, []);

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="admin-shell">

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-overlay"
          aria-label="Close navigation"
          onClick={closeSidebar}
        />
      )}

      {/* SIDEBAR */}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>

        <div className="admin-sidebar-brand">
          <Brand name={restaurantName} />

          <button
            type="button"
            className="sidebar-close"
            aria-label="Close sidebar"
            onClick={closeSidebar}
          >
            <X size={20} />
          </button>
        </div>

        <div className="side-label">WORKSPACE</div>

        <nav className="admin-navigation">
          {links.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin'}
              onClick={closeSidebar}
              className={({ isActive }) =>
                `admin-nav-link ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={19} strokeWidth={1.9} />

              <span>{label}</span>

              <ChevronRight size={15} className="nav-chevron" />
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
              <small>Management portal</small>
            </div>
          </div>

          <div className="side-footer">
            <span className="avatar">AD</span>

            <div className="admin-profile-info">
              <b>Restaurant Admin</b>
              <small>Owner account</small>
            </div>

            <span className="admin-profile-status" />
          </div>
        </div>
      </aside>

      {/* MAIN SECTION */}

      <main className="admin-main">

        {/* TOPBAR */}

        <header className="admin-topbar">

          <div className="admin-topbar-left">

            <button
              type="button"
              className="admin-menu-toggle"
              aria-label="Open navigation"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
            >
              <MenuIcon size={21} />
            </button>

            <div className="admin-breadcrumb">
              <span>{restaurantName}</span>
              <ChevronRight size={14} />
              <b>{currentPage}</b>
            </div>
          </div>

          <div className="admin-topbar-right">
            <div className="admin-workspace-status">
              <span className="live-indicator" />
              <span>Live workspace</span>
            </div>

            <div className="admin-topbar-avatar">AD</div>
          </div>
        </header>

        {/* PAGE CONTENT */}

        <div className="admin-content">
          <Outlet />
        </div>

      </main>

      {/* =================================================
          GLOBAL NEW ORDER ALERT
      ================================================= */}

      {activeOrder && (
        <div className="global-order-overlay">
          <section
            className="global-order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="global-order-title"
          >

            {/* MODAL HEADER */}

            <div className="global-order-header">
              <div className="global-order-icon">
                <ShoppingBag size={27} />
              </div>

              <div className="global-order-live">
                <span />
                LIVE ORDER
              </div>

              <span className="global-order-queue">
                {alertQueue.length > 1
                  ? `+${alertQueue.length - 1} waiting`
                  : 'New arrival'}
              </span>
            </div>

            {/* ANNOUNCEMENT */}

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
                  {getMarathiTableNumber(activeOrder.tableNumber)}
                </strong>
              </div>

              <p>
                {getMarathiAnnouncement(activeOrder.tableNumber)}
              </p>
            </div>

            {/* ORDER SUMMARY */}

            <div className="global-order-summary">
              <div>
                <small>ORDER NUMBER</small>
                <strong>{activeOrder.orderNumber}</strong>
              </div>

              <div>
                <small>ORDER TOTAL</small>
                <strong>{formatCurrency(activeOrder.total)}</strong>
              </div>
            </div>

            {/* CUSTOMER DETAILS */}

            <div className="global-order-customer">
              <div>
                <span>Customer</span>
                <strong>{activeOrder.customerName || 'Customer'}</strong>
              </div>

              <div>
                <span>Table</span>
                <strong>{activeOrder.tableNumber}</strong>
              </div>

              <div>
                <span>Order time</span>
                <strong>{formatOrderTime(activeOrder.createdAt)}</strong>
              </div>
            </div>

            {/* ITEMS */}

            <div className="global-order-items">
              <div className="global-order-items-heading">
                <strong>Order items</strong>
                <span>{activeOrder.items?.length || 0} items</span>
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
                        {item.size || 'Full'} · Qty {getQuantity(item)}
                      </small>
                    </div>

                    <span>
                      {item.unitPrice !== undefined
                        ? formatCurrency(
                            Number(item.unitPrice) * getQuantity(item)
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

            {/* PAYMENT STATUS */}

            <div
              className={`global-order-payment ${getPaymentType(
                activeOrder.paymentStatus
              )}`}
            >
              {getPaymentType(activeOrder.paymentStatus) === 'received' ? (
                <CheckCircle2 size={17} />
              ) : (
                <AlertCircle size={17} />
              )}

              <span>
                Payment: {getPaymentLabel(activeOrder.paymentStatus)}
              </span>
            </div>

            {/* TOTAL */}

            <div className="global-order-total">
              <span>Total payable</span>
              <strong>{formatCurrency(activeOrder.total)}</strong>
            </div>

            {/* ACTIONS */}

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
                  window.location.href = '/admin/orders';
                }}
              >
                Manage orders
                <ArrowUpRight size={17} />
              </button>
            </div>

            <div className="global-order-audio-status">
              <Volume2 size={15} />
              Marathi voice announcement enabled
            </div>

          </section>
        </div>
      )}

    </div>
  );
}
