import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  CheckCircle2,
  RefreshCw,
  Bell,
  X,
  Volume2,
  ArrowUpRight,
  CreditCard,
  AlertCircle,
  ChefHat,
  PackageCheck,
  CalendarDays,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import SectionTitle from '../../components/SectionTitle';
import StatCard from '../../components/StatCard';
import { api } from '../../services/api';

import './AdminDashboard.scss';

// =====================================================
// TYPES
// =====================================================

interface OrderItem {
  name: string;
  size?: string;
  quantity?: number;
  qty?: number;
  unitPrice?: number;
  image?: string;
}

interface Order {
  _id: string;
  orderNumber: string;
  customerName: string;
  tableNumber: string;
  items: OrderItem[];
  subtotal?: number;
  total: number;
  status: string;
  paymentStatus?: string;
  utr?: string;
  createdAt?: string;
}

interface Notification {
  id: string;
  order: Order;
  time: Date;
  read: boolean;
}

// =====================================================
// HELPERS
// =====================================================

function normalize(value?: string) {
  return String(value || '').trim().toLowerCase();
}

function getPaymentStatus(status?: string) {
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

function getPaymentLabel(status?: string) {
  const value = normalize(status);

  if (getPaymentStatus(value) === 'received') return 'Paid';
  if (value === 'refunded') return 'Refunded';
  if (value === 'failed') return 'Failed';
  if (value === 'verification') return 'Awaiting verification';

  return 'Not paid';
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

function isToday(date?: string) {
  if (!date) return false;

  const parsed = new Date(date);
  const today = new Date();

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getDate() === today.getDate() &&
    parsed.getMonth() === today.getMonth() &&
    parsed.getFullYear() === today.getFullYear()
  );
}

// =====================================================
// COMPONENT
// =====================================================

export default function DashboardPage() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // New order popup
  const [newOrderPopup, setNewOrderPopup] = useState<Order | null>(null);

  // Notifications
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationOpen, setNotificationOpen] = useState(false);

  // Sound
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioContext = useRef<AudioContext | null>(null);

  // Track previously seen orders
  const knownOrderIds = useRef<Set<string>>(new Set());
  const initialLoadComplete = useRef(false);
  const requestInProgress = useRef(false);

  // ===================================================
  // ACTIVATE SOUND
  // ===================================================

  const enableSound = async () => {
    try {
      if (!audioContext.current) {
        audioContext.current = new window.AudioContext();
      }

      await audioContext.current.resume();

      setSoundEnabled(true);
    } catch (err) {
      console.error('Unable to activate notification sound:', err);
      setError(
        'Unable to activate sound. Please check your browser settings.'
      );
    }
  };

  // ===================================================
  // LONG ORDER ALERT
  // ===================================================

  const playAlertSound = useCallback(
    (numberOfOrders = 1) => {
      const context = audioContext.current;

      if (!soundEnabled || !context || context.state !== 'running') {
        return;
      }

      const melody = [
        { frequency: 880, delay: 0, duration: 0.42 },
        { frequency: 1174, delay: 0.48, duration: 0.42 },
        { frequency: 1396, delay: 0.96, duration: 0.42 },
        { frequency: 1174, delay: 1.44, duration: 0.42 },
        { frequency: 1396, delay: 1.92, duration: 0.42 },
        { frequency: 1760, delay: 2.4, duration: 0.72 },
      ];

      for (let orderIndex = 0; orderIndex < numberOfOrders; orderIndex++) {
        const orderOffset = orderIndex * 3.5;

        melody.forEach(({ frequency, delay, duration }) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();

          const startTime =
            context.currentTime + orderOffset + delay;

          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(frequency, startTime);

          gain.gain.setValueAtTime(0.0001, startTime);
          gain.gain.exponentialRampToValueAtTime(
            0.2,
            startTime + 0.035
          );
          gain.gain.setValueAtTime(
            0.2,
            startTime + duration - 0.1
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
      }
    },
    [soundEnabled]
  );

  // ===================================================
  // LOAD ORDERS + DETECT NEW ORDERS
  // ===================================================

  const loadOrders = useCallback(
    async (isRefresh = false) => {
      if (requestInProgress.current) return;

      requestInProgress.current = true;

      try {
        if (isRefresh) {
          setRefreshing(true);
        }

        setError('');

        const data = await api<Order[]>('/orders');

        const latestOrders = Array.isArray(data)
          ? [...data].sort((a, b) => {
              return (
                new Date(b.createdAt || 0).getTime() -
                new Date(a.createdAt || 0).getTime()
              );
            })
          : [];

        if (!initialLoadComplete.current) {
          knownOrderIds.current = new Set(
            latestOrders.map((order) => order._id)
          );

          initialLoadComplete.current = true;
        } else {
          const newOrders = latestOrders.filter(
            (order) =>
              order._id && !knownOrderIds.current.has(order._id)
          );

          latestOrders.forEach((order) => {
            knownOrderIds.current.add(order._id);
          });

          if (newOrders.length > 0) {
            const newNotifications: Notification[] = newOrders.map(
              (order) => ({
                id: order._id,
                order,
                time: new Date(),
                read: false,
              })
            );

            setNotifications((previous) =>
              [...newNotifications, ...previous].slice(0, 30)
            );

            setNewOrderPopup((current) => current || newOrders[0]);
            playAlertSound(newOrders.length);
          }
        }

        setOrders(latestOrders);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load dashboard orders.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
        requestInProgress.current = false;
      }
    },
    [playAlertSound]
  );

  // ===================================================
  // AUTOMATIC REFRESH
  // ===================================================

  useEffect(() => {
    loadOrders();

    const interval = window.setInterval(() => {
      loadOrders(true);
    }, 5000);

    return () => {
      window.clearInterval(interval);
    };
  }, [loadOrders]);

  // ===================================================
  // DASHBOARD CALCULATIONS
  // ===================================================

  const todaysOrders = useMemo(
    () => orders.filter((order) => isToday(order.createdAt)),
    [orders]
  );

  const receivedOrders = todaysOrders.filter((order) =>
    ['received', 'paid', 'verified', 'success', 'successful'].includes(
      normalize(order.paymentStatus)
    )
  );

  const pendingPayments = todaysOrders.filter(
    (order) => getPaymentStatus(order.paymentStatus) === 'pending'
  );

  const failedPayments = todaysOrders.filter(
    (order) => getPaymentStatus(order.paymentStatus) === 'failed'
  );

  const receivedAmount = receivedOrders.reduce(
    (sum, order) => sum + Number(order.total || 0),
    0
  );

  const preparingOrders = todaysOrders.filter((order) =>
    ['preparing', 'in preparation', 'being prepared'].includes(
      normalize(order.status)
    )
  );

  const completedOrders = todaysOrders.filter((order) =>
    ['completed', 'served', 'delivered'].includes(
      normalize(order.status)
    )
  );

  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  const recentOrders = orders.slice(0, 6);

  // ===================================================
  // NOTIFICATION ACTIONS
  // ===================================================

  const openNotification = (notification: Notification) => {
    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notification.id ? { ...item, read: true } : item
      )
    );

    setNotificationOpen(false);
    setNewOrderPopup(notification.order);
  };

  const markAllRead = () => {
    setNotifications((previous) =>
      previous.map((item) => ({
        ...item,
        read: true,
      }))
    );
  };

  const openOrderDetails = () => {
    setNewOrderPopup(null);
    navigate('/admin/orders');
  };

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="admin-dashboard">
      {/* GOLDEN-AMBER EXECUTIVE HERO HEADER */}
      <div className="dashboard-hero-banner">
        <div className="dash-hero-pattern" aria-hidden="true" />

        <div className="dashboard-topbar">
          <div className="dash-title-wrap">
            <span className="dash-kicker-pill">
              <Zap size={12} />
              SHRI HARI COMMAND
            </span>
            <SectionTitle
              eyebrow="OVERVIEW"
              title="Good afternoon, Admin"
              description="Here is what is happening in your restaurant today."
            />
          </div>

          <div className="dashboard-top-actions">
            {/* SOUND ACTIVATION BUTTON WITH BLINKER */}
            <button
              type="button"
              className={`dashboard-sound-btn ${
                soundEnabled ? 'enabled' : ''
              }`}
              onClick={enableSound}
              disabled={soundEnabled}
              title={
                soundEnabled
                  ? 'Order alerts are active'
                  : 'Activate order alerts'
              }
            >
              <Volume2 size={17} />

              <span>
                {soundEnabled ? 'Sound active' : 'Activate sound'}
              </span>

              <span className="sound-status-dot" />
            </button>

            {/* NOTIFICATION BELL */}
            <div className="dashboard-notification-wrapper">
              <button
                type="button"
                className={`dashboard-bell-btn ${
                  notificationOpen ? 'active' : ''
                } ${unreadCount > 0 ? 'has-unread' : ''}`}
                onClick={() => setNotificationOpen((value) => !value)}
                aria-label="Open notifications"
              >
                <Bell size={19} />

                {unreadCount > 0 && (
                  <span className="notification-count">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notificationOpen && (
                <>
                  <button
                    type="button"
                    className="notification-dismiss-layer"
                    aria-label="Close notifications"
                    onClick={() => setNotificationOpen(false)}
                  />

                  <div className="dashboard-notification-dropdown">
                    <div className="notification-dropdown-header">
                      <div>
                        <h3>Notifications</h3>
                        <p>
                          {unreadCount} unread notification
                          {unreadCount === 1 ? '' : 's'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={markAllRead}
                        disabled={unreadCount === 0}
                      >
                        Mark all read
                      </button>
                    </div>

                    <div className="notification-list">
                      {notifications.length > 0 ? (
                        notifications.map((notification) => (
                          <button
                            type="button"
                            key={notification.id}
                            className={`notification-item ${
                              notification.read ? 'read' : 'unread'
                            }`}
                            onClick={() => openNotification(notification)}
                          >
                            <span className="notification-item-icon">
                              <ShoppingBag size={16} />
                            </span>

                            <span className="notification-item-content">
                              <strong>
                                New order {notification.order.orderNumber}
                              </strong>

                              <small>
                                {notification.order.customerName} · Table{' '}
                                {notification.order.tableNumber}
                              </small>

                              <small>
                                {formatCurrency(notification.order.total)}{' '}
                                ·{' '}
                                {getPaymentLabel(
                                  notification.order.paymentStatus
                                )}
                              </small>

                              <time>
                                {notification.time.toLocaleTimeString(
                                  [],
                                  {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  }
                                )}
                              </time>
                            </span>

                            {!notification.read && (
                              <span className="notification-unread-dot" />
                            )}
                          </button>
                        ))
                      ) : (
                        <div className="notification-empty">
                          <Bell size={24} />
                          <strong>No notifications yet</strong>
                          <span>New orders will appear here.</span>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* LIVE REFRESH BAR */}
      <div className="dashboard-live-row">
        <div className="dashboard-live-status">
          <span className="dashboard-live-dot" />
          <strong>LIVE DASHBOARD</strong>
          <span>Auto updating every 5 seconds</span>
        </div>

        <button
          type="button"
          className="dashboard-refresh-btn"
          onClick={() => loadOrders(true)}
          disabled={refreshing}
        >
          <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
          <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* ERROR BANNER */}
      {error && (
        <div className="dashboard-error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {/* KPI STATS GRID */}
      <div className="stats-grid">
        <StatCard
          label="Payments received today"
          value={formatCurrency(receivedAmount)}
          meta={`${receivedOrders.length} orders marked paid`}
          icon={<IndianRupee />}
        />

        <StatCard
          label="Orders today"
          value={String(todaysOrders.length)}
          meta="Orders received today"
          icon={<ShoppingBag />}
        />

        <StatCard
          label="In preparation"
          value={String(preparingOrders.length)}
          meta="Kitchen queue"
          icon={<Clock />}
        />

        <StatCard
          label="Completed"
          value={String(completedOrders.length)}
          meta="Completed orders today"
          icon={<CheckCircle2 />}
        />
      </div>

      {/* PAYMENT SUMMARY SECTION */}
      <section className="dashboard-payment-section">
        <div className="dashboard-section-heading">
          <div>
            <span>PAYMENT OVERVIEW</span>
            <h2>Today's payments</h2>
          </div>

          <CreditCard size={20} />
        </div>

        <div className="dashboard-payment-grid">
          <div className="payment-summary-card received">
            <div className="payment-summary-icon">
              <CheckCircle2 size={18} />
            </div>

            <div>
              <small>Received / Paid</small>
              <strong>{receivedOrders.length}</strong>
              <span>{formatCurrency(receivedAmount)}</span>
            </div>
          </div>

          <div className="payment-summary-card pending">
            <div className="payment-summary-icon">
              <Clock size={18} />
            </div>

            <div>
              <small>Pending payments</small>
              <strong>{pendingPayments.length}</strong>
              <span>Awaiting confirmation</span>
            </div>
          </div>

          <div className="payment-summary-card failed">
            <div className="payment-summary-icon">
              <AlertCircle size={18} />
            </div>

            <div>
              <small>Failed / Refunded</small>
              <strong>{failedPayments.length}</strong>
              <span>Requires attention</span>
            </div>
          </div>
        </div>

        <p className="dashboard-payment-note">
          Revenue includes only orders marked paid. Customer-submitted UTR
          references are not independently bank-verified.
        </p>
      </section>

      {/* LOWER DASHBOARD: RECENT ORDERS + QUICK ACTIONS */}
      <div className="dashboard-lower">
        {/* RECENT ORDERS */}
        <section className="panel dashboard-recent-panel">
          <div className="panel-heading">
            <div>
              <span>RESTAURANT ACTIVITY</span>
              <h2>Recent orders</h2>
            </div>

            <button type="button" onClick={() => navigate('/admin/orders')}>
              <span>View all</span>
              <ArrowUpRight size={15} />
            </button>
          </div>

          {loading ? (
            <div className="dashboard-loading-inline">
              <RefreshCw size={16} className="spin" />
              <span>Loading orders...</span>
            </div>
          ) : recentOrders.length > 0 ? (
            <div className="dashboard-recent-list">
              {recentOrders.map((order, idx) => (
                <div
                  className="recent-order"
                  key={order._id}
                  style={{ animationDelay: `${idx * 55}ms` }}
                >
                  <div className="recent-order-main">
                    <div className="recent-order-icon">
                      <ShoppingBag size={17} />
                    </div>

                    <div className="recent-order-info">
                      <b>{order.orderNumber}</b>

                      <small>
                        {order.customerName} · Table {order.tableNumber}
                      </small>

                      <small>{formatOrderTime(order.createdAt)}</small>
                    </div>
                  </div>

                  <div className="recent-order-right">
                    <strong>{formatCurrency(order.total)}</strong>

                    <span
                      className={`dashboard-payment-chip ${getPaymentStatus(
                        order.paymentStatus
                      )}`}
                    >
                      {getPaymentLabel(order.paymentStatus)}
                    </span>

                    <span className="status-chip">{order.status}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty">
              <ShoppingBag size={27} />
              <strong>No recent orders</strong>
              <span>New customer orders will appear here.</span>
            </div>
          )}
        </section>

        {/* QUICK ACTIONS */}
        <section className="panel quick-panel">
          <div className="panel-heading">
            <div>
              <span>MANAGEMENT</span>
              <h2>Quick actions</h2>
            </div>
          </div>

          <button type="button" onClick={() => navigate('/admin/menu')}>
            <span className="quick-action-icon">
              <ShoppingBag size={18} />
            </span>

            <span className="quick-action-copy">
              <strong>Manage menu</strong>
              <small>Add or update food items</small>
            </span>

            <ArrowUpRight size={16} className="quick-arrow" />
          </button>

          <button type="button" onClick={() => navigate('/admin/tables')}>
            <span className="quick-action-icon">
              <CalendarDays size={18} />
            </span>

            <span className="quick-action-copy">
              <strong>Table QR codes</strong>
              <small>Manage restaurant tables</small>
            </span>

            <ArrowUpRight size={16} className="quick-arrow" />
          </button>

          <button type="button" onClick={() => navigate('/admin/tracking')}>
            <span className="quick-action-icon">
              <ChefHat size={18} />
            </span>

            <span className="quick-action-copy">
              <strong>Kitchen board</strong>
              <small>Monitor active preparation</small>
            </span>

            <ArrowUpRight size={16} className="quick-arrow" />
          </button>

          <button type="button" onClick={() => navigate('/admin/reports')}>
            <span className="quick-action-icon">
              <PackageCheck size={18} />
            </span>

            <span className="quick-action-copy">
              <strong>Reports</strong>
              <small>View restaurant performance</small>
            </span>

            <ArrowUpRight size={16} className="quick-arrow" />
          </button>
        </section>
      </div>

      {/* NEW ORDER FULL-SCREEN ALERT POPUP */}
      {newOrderPopup && (
        <div className="new-order-overlay">
          <section
            className="new-order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-order-title"
          >
            <div className="new-order-top">
              <div className="new-order-alert-icon">
                <span className="popup-beacon" aria-hidden="true" />
                <ShoppingBag size={24} />
              </div>

              <button
                type="button"
                className="new-order-close"
                onClick={() => setNewOrderPopup(null)}
                aria-label="Close new order alert"
              >
                <X size={20} />
              </button>
            </div>

            <div className="new-order-heading">
              <span className="new-order-label">
                <span />
                INCOMING ORDER
              </span>

              <h2 id="new-order-title">New order received!</h2>

              <p>
                A customer has placed a new order. Please review and start
                processing.
              </p>
            </div>

            {/* ORDER NUMBER AND AMOUNT */}
            <div className="new-order-number-card">
              <div>
                <small>ORDER NUMBER</small>
                <strong>{newOrderPopup.orderNumber}</strong>
              </div>

              <div className="new-order-amount">
                <small>ORDER TOTAL</small>
                <strong>{formatCurrency(newOrderPopup.total)}</strong>
              </div>
            </div>

            {/* CUSTOMER DETAILS */}
            <div className="new-order-details-grid">
              <div className="new-order-detail">
                <span>Customer</span>
                <strong>{newOrderPopup.customerName}</strong>
              </div>

              <div className="new-order-detail">
                <span>Table number</span>
                <strong>Table {newOrderPopup.tableNumber}</strong>
              </div>

              <div className="new-order-detail">
                <span>Order time</span>
                <strong>{formatOrderTime(newOrderPopup.createdAt)}</strong>
              </div>

              <div className="new-order-detail">
                <span>Payment status</span>
                <strong
                  className={`new-order-payment ${getPaymentStatus(
                    newOrderPopup.paymentStatus
                  )}`}
                >
                  {getPaymentLabel(newOrderPopup.paymentStatus)}
                </strong>
              </div>
            </div>

            {/* ORDER ITEMS */}
            <div className="new-order-items-section">
              <div className="new-order-items-heading">
                <h3>Order items</h3>
                <span>{newOrderPopup.items?.length || 0} items</span>
              </div>

              <div className="new-order-items-list">
                {newOrderPopup.items?.length ? (
                  newOrderPopup.items.map((item, index) => (
                    <div
                      className="new-order-item"
                      key={`${item.name}-${index}`}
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
                          : `${getQuantity(item)} ×`}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="new-order-no-items">
                    Item details are unavailable.
                  </div>
                )}
              </div>

              <div className="new-order-total">
                <span>Total payable</span>
                <strong>{formatCurrency(newOrderPopup.total)}</strong>
              </div>
            </div>

            {/* PAYMENT MESSAGE */}
            {getPaymentStatus(newOrderPopup.paymentStatus) === 'pending' && (
              <div className="new-order-payment-warning">
                <AlertCircle size={17} />
                <span>
                  Payment is not yet confirmed. Check the payment reference
                  before marking it as received.
                </span>
              </div>
            )}

            {getPaymentStatus(newOrderPopup.paymentStatus) ===
              'received' && (
              <div className="new-order-payment-success">
                <CheckCircle2 size={17} />
                <span>Payment is marked as received.</span>
              </div>
            )}

            {getPaymentStatus(newOrderPopup.paymentStatus) === 'failed' && (
              <div className="new-order-payment-warning">
                <AlertCircle size={17} />
                <span>
                  Payment has failed or been refunded. Please review this
                  order.
                </span>
              </div>
            )}

            {/* ACTIONS */}
            <div className="new-order-actions">
              <button
                type="button"
                className="new-order-dismiss-btn"
                onClick={() => setNewOrderPopup(null)}
              >
                Dismiss
              </button>

              <button
                type="button"
                className="new-order-view-btn"
                onClick={openOrderDetails}
              >
                <span>Open order management</span>
                <ArrowUpRight size={17} />
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}