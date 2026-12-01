
import { useCallback, useEffect, useState } from 'react';
import {
  Clock3,
  CheckCircle2,
  ChefHat,
  PackageCheck,
  Utensils,
  RefreshCw,
  ArrowRight,
  Radio,
  ShoppingBag,
  X,
  CreditCard,
  Activity,
  Zap,
  UtensilsCrossed,
  ReceiptText,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import SectionTitle from '../../components/SectionTitle';
import {
  customerRequest,
  getSession,
} from '../../utils/session';

import './HistoryPage.scss';

// =====================================================
// TYPES
// =====================================================

interface OrderItem {
  name: string;
  size?: string;
  quantity: number;
  qty?: number;
  unitPrice?: number;
  image?: string;
}

interface OrderHistoryEntry {
  status: string;
  at: string;
  note?: string;
}

interface Order {
  _id: string;
  id?: string;
  orderNumber: string;
  customerName?: string;
  tableNumber: string;
  items: OrderItem[];
  total: number;
  subtotal?: number;
  status: string;
  paymentStatus?: string;
  estimatedMinutes?: number;
  estimatedReadyAt?: string;
  createdAt?: string;
  date?: string;
  statusHistory: OrderHistoryEntry[];
}

// =====================================================
// CONSTANTS
// =====================================================

const STATUS_STEPS = [
  {
    title: 'Payment verification',
    aliases: ['payment verification', 'payment pending'],
    description: 'Your payment is being checked.',
    icon: CreditCard,
  },
  {
    title: 'Order confirmed',
    aliases: ['order confirmed', 'confirmed', 'accepted'],
    description: 'Your order has been accepted.',
    icon: CheckCircle2,
  },
  {
    title: 'Preparing',
    aliases: ['preparing', 'in preparation', 'being prepared'],
    description: 'Our kitchen is preparing your food.',
    icon: ChefHat,
  },
  {
    title: 'Ready for pickup',
    aliases: ['ready for pickup', 'ready', 'ready for serving'],
    description: 'Your food is ready to serve.',
    icon: PackageCheck,
  },
  {
    title: 'Completed',
    aliases: ['completed', 'delivered'],
    description: 'Your order has been completed.',
    icon: Utensils,
  },
];

const REFRESH_INTERVAL = 5000;

// =====================================================
// HELPERS
// =====================================================

function getOrderId(order: Order): string {
  return String(order.orderNumber || order._id || order.id || '');
}

function normalizeStatus(status?: string): string {
  return String(status || '').trim().toLowerCase();
}

function getStatusIndex(status: string): number {
  const normalized = normalizeStatus(status);

  return STATUS_STEPS.findIndex((step) =>
    step.aliases.includes(normalized)
  );
}

function getPaymentStatus(status?: string): string {
  const normalized = normalizeStatus(status);

  if (
    ['received', 'paid', 'verified', 'success', 'successful'].includes(
      normalized
    )
  ) {
    return 'Received';
  }

  if (normalized === 'refunded') {
    return 'Refunded';
  }

  if (normalized === 'failed') {
    return 'Failed';
  }

  return 'Pending';
}

function formatDate(date?: string): string {
  if (!date) return 'Date unavailable';

  const parsed = new Date(date);

  return Number.isNaN(parsed.getTime())
    ? 'Date unavailable'
    : parsed.toLocaleString([], {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
}

function formatTime(date?: string): string {
  if (!date) return '';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return '';

  return parsed.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getItemName(item: OrderItem): string {
  return item.name || 'Food item';
}

function getItemQuantity(item: OrderItem): number {
  return Number(item.quantity || item.qty || 1);
}

function getItemPrice(item: OrderItem): number {
  return Number(item.unitPrice || 0);
}

function getStepHistory(
  order: Order,
  aliases: string[]
): OrderHistoryEntry | undefined {
  const entries = order.statusHistory || [];

  const matchingEntries = entries
    .filter((entry) =>
      aliases.includes(normalizeStatus(entry.status))
    )
    .sort(
      (a, b) =>
        new Date(a.at).getTime() - new Date(b.at).getTime()
    );

  return matchingEntries[matchingEntries.length - 1];
}

// =====================================================
// PREPARATION TIMER HELPERS
// =====================================================

function formatCountdown(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return [
      String(hours).padStart(2, '0'),
      String(minutes).padStart(2, '0'),
      String(remainingSeconds).padStart(2, '0'),
    ].join(':');
  }

  return [
    String(minutes).padStart(2, '0'),
    String(remainingSeconds).padStart(2, '0'),
  ].join(':');
}

function formatDelay(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes === 0) {
    return `${remainingSeconds} seconds`;
  }

  return `${minutes}m ${remainingSeconds}s`;
}

// =====================================================
// COMPONENT
// =====================================================

export default function HistoryPage() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState('');
  const [trackingError, setTrackingError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Local clock updates every second for the countdown.
  const [clockNow, setClockNow] = useState(Date.now());

  const session = getSession();

  const tableLabel =
    session?.table || localStorage.getItem('qrTable') || '2';

  // ===================================================
  // LIVE COUNTDOWN CLOCK
  // ===================================================

  useEffect(() => {
    const interval = window.setInterval(() => {
      setClockNow(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  // ===================================================
  // LOAD CUSTOMER ORDER HISTORY
  // ===================================================

  const loadHistory = useCallback(
    async (isRefresh = false) => {
      if (!getSession()) {
        navigate('/', { replace: true });
        return;
      }

      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError('');

        const response = await customerRequest('/orders/mine');

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));

          throw new Error(
            data.message || 'Unable to load your orders.'
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error('Invalid order history response.');
        }

        setOrders(data);

        setSelectedOrder((current) => {
          if (!current) return null;

          return (
            data.find((order: Order) => order._id === current._id) ||
            current
          );
        });

        setLastUpdated(new Date());
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load order history.';

        if (
          message.toLowerCase().includes('session') ||
          message.toLowerCase().includes('expired')
        ) {
          navigate('/', { replace: true });
          return;
        }

        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    loadHistory();

    const interval = window.setInterval(() => {
      loadHistory(true);
    }, REFRESH_INTERVAL);

    return () => window.clearInterval(interval);
  }, [loadHistory]);

  // ===================================================
  // OPEN TRACKING POPUP
  // ===================================================

  const openTracking = async (localOrder: Order) => {
    const identifier = getOrderId(localOrder);

    if (!identifier) {
      setTrackingError(
        'This order does not have a valid order number.'
      );
      return;
    }

    setSelectedOrder(localOrder);
    setLoadingOrder(true);
    setTrackingError('');

    try {
      const response = await customerRequest(
        `/orders/mine/${encodeURIComponent(identifier)}`
      );

      const data = await response.json();

      if (!response.ok || !data.success || !data.order) {
        throw new Error(data.message || 'Order not found.');
      }

      setSelectedOrder(data.order);
      setLastUpdated(new Date());
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load order tracking.';

      setTrackingError(message);

      if (
        message.toLowerCase().includes('session') ||
        message.toLowerCase().includes('expired')
      ) {
        navigate('/', { replace: true });
      }
    } finally {
      setLoadingOrder(false);
    }
  };

  // ===================================================
  // CLOSE POPUP
  // ===================================================

  const closeTracking = useCallback(() => {
    setSelectedOrder(null);
    setTrackingError('');
  }, []);

  useEffect(() => {
    if (!selectedOrder) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeTracking();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.classList.add('sh-modal-open');

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove('sh-modal-open');
    };
  }, [selectedOrder, closeTracking]);

  // ===================================================
  // REFRESH OPEN ORDER DETAILS
  // ===================================================

  useEffect(() => {
    if (!selectedOrder) return;

    const identifier = getOrderId(selectedOrder);
    let active = true;

    const refreshSelectedOrder = async () => {
      try {
        const response = await customerRequest(
          `/orders/mine/${encodeURIComponent(identifier)}`
        );

        if (!response.ok) return;

        const data = await response.json();

        if (active && data.success && data.order) {
          setSelectedOrder(data.order);
          setLastUpdated(new Date());
        }
      } catch (err) {
        console.error('Tracking refresh error:', err);
      }
    };

    const interval = window.setInterval(
      refreshSelectedOrder,
      REFRESH_INTERVAL
    );

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [selectedOrder?._id]);

  // ===================================================
  // TRACKING DATA
  // ===================================================

  const currentStatusIndex = selectedOrder
    ? getStatusIndex(selectedOrder.status)
    : -1;

  const estimatedTime = selectedOrder?.estimatedReadyAt
    ? new Date(selectedOrder.estimatedReadyAt)
    : null;

  const isValidEstimate =
    estimatedTime !== null &&
    !Number.isNaN(estimatedTime.getTime());

  const remainingSeconds = isValidEstimate
    ? Math.ceil((estimatedTime!.getTime() - clockNow) / 1000)
    : null;

  const normalizedOrderStatus = normalizeStatus(
    selectedOrder?.status
  );

  const isCompleted = [
    'completed',
    'delivered',
  ].includes(normalizedOrderStatus);

  const isReady = [
    'ready',
    'ready for pickup',
    'ready for serving',
  ].includes(normalizedOrderStatus);

  const isCancelled =
    normalizedOrderStatus.includes('cancel') ||
    normalizedOrderStatus.includes('reject');

  const isPreparationActive =
    isValidEstimate &&
    !isCompleted &&
    !isReady &&
    !isCancelled;

  const isDelayed =
    isPreparationActive &&
    remainingSeconds !== null &&
    remainingSeconds <= 0;

  const paymentStatus = selectedOrder
    ? getPaymentStatus(selectedOrder.paymentStatus)
    : 'Pending';

  const paymentReceived = paymentStatus === 'Received';

  const hasValidImage = (img?: string) =>
    Boolean(img && img.trim() && !img.includes('placehold.co'));

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="page-wrap sh-history-page">
      <div className="sh-history-head">
        <span className="sh-history-eyebrow">
          SHRI HARI · TABLE {tableLabel}
        </span>

        <SectionTitle
          title="Your orders"
          description="Live kitchen updates & order history."
        />
      </div>

      {/* LIVE KITCHEN SYNC BAR */}
      <div className="sh-sync-bar">
        <div className="sh-sync-left">
          <span className="sh-pulse-dot" />

          <div>
            <strong>LIVE KITCHEN SYNC</strong>

            <small>
              {lastUpdated
                ? `Updated ${lastUpdated.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}`
                : 'Connecting...'}
            </small>
          </div>
        </div>

        <button
          type="button"
          className="sh-sync-btn"
          onClick={() => loadHistory(true)}
          disabled={loading || refreshing}
        >
          <RefreshCw
            size={14}
            className={refreshing ? 'sh-spin' : ''}
          />

          {refreshing ? 'Syncing...' : 'Refresh'}
        </button>
      </div>

      {/* ORDER LIST */}
      {loading ? (
        <div className="sh-state-box">
          <RefreshCw className="sh-spin" size={24} />
          <strong>Loading your orders</strong>
          <span>Fetching live updates from Shri Hari Kitchen...</span>
        </div>
      ) : orders.length > 0 ? (
        <div className="sh-orders-grid">
          {orders.map((order, idx) => {
            const identifier = getOrderId(order);
            const orderPayment = getPaymentStatus(order.paymentStatus);

            const done = [
              'completed',
              'delivered',
            ].includes(normalizeStatus(order.status));

            return (
              <div
                className={`sh-order-card ${done ? 'is-done' : 'is-live'}`}
                key={order._id || identifier}
                style={{ animationDelay: `${idx * 65}ms` }}
                onClick={() => openTracking(order)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openTracking(order);
                  }
                }}
              >
                {/* TOP ROW */}
                <div className="sh-card-top">
                  <div className="sh-card-id-group">
                    <div className="sh-receipt-icon">
                      <ReceiptText size={17} />
                    </div>

                    <div>
                      <span className="sh-micro-label">
                        ORDER NUMBER
                      </span>

                      <strong className="sh-order-num">
                        {order.orderNumber || identifier}
                      </strong>

                      <small className="sh-order-date">
                        {formatDate(order.createdAt || order.date)}
                      </small>
                    </div>
                  </div>

                  <span
                    className={`sh-status-pill ${
                      done ? 'completed' : 'active'
                    }`}
                  >
                    <i />
                    {order.status || 'Pending'}
                  </span>
                </div>

                {/* FOOD ITEMS */}
                <div className="sh-dish-chips">
                  {order.items?.map((item, i) => (
                    <span className="sh-dish-chip" key={i}>
                      <b>{getItemQuantity(item)}×</b>{' '}
                      {getItemName(item)}
                    </span>
                  ))}
                </div>

                {/* BOTTOM ROW */}
                <div className="sh-card-bottom">
                  <div className="sh-meta-badges">
                    <span className="sh-table-tag">
                      Table {order.tableNumber || tableLabel}
                    </span>

                    <span
                      className={`sh-pay-tag ${orderPayment.toLowerCase()}`}
                    >
                      <CheckCircle2 size={12} />
                      {orderPayment}
                    </span>
                  </div>

                  <div className="sh-price-action">
                    <strong className="sh-order-total">
                      ₹{Number(order.total || 0).toFixed(2)}
                    </strong>

                    <span className="sh-track-cta">
                      Track
                      <ArrowRight size={14} strokeWidth={2.6} />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="sh-state-box is-empty">
          <div className="sh-empty-icon">
            <ShoppingBag size={28} />
          </div>

          <h3>No orders yet</h3>

          <p>
            Once you place an order at Table {tableLabel}, your live
            order tracking and history will appear here.
          </p>

          <Link to="/menu" className="sh-explore-btn">
            Explore menu
            <ArrowRight size={16} strokeWidth={2.5} />
          </Link>
        </div>
      )}

      {error && <div className="sh-error-alert">{error}</div>}

      {trackingError && !selectedOrder && (
        <div className="sh-error-alert">{trackingError}</div>
      )}

      {/* =================================================
          LIVE TRACKING MODAL
      ================================================= */}
      {selectedOrder && (
        <div
          className="sh-modal-backdrop"
          onClick={closeTracking}
        >
          <section
            className="sh-modal-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sh-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            {/* MODAL HEADER */}
            <div className="sh-modal-header">
              <div className="sh-modal-title-group">
                <div className="sh-modal-badge">
                  <Activity size={19} />
                </div>

                <div>
                  <span className="sh-modal-kicker">
                    ORDER TRACKING
                  </span>

                  <h2 id="sh-modal-title">
                    {selectedOrder.orderNumber}
                  </h2>

                  <p>Table {selectedOrder.tableNumber}</p>
                </div>
              </div>

              <button
                type="button"
                className="sh-modal-close"
                onClick={closeTracking}
                aria-label="Close tracking"
              >
                <X size={18} strokeWidth={2.5} />
              </button>
            </div>

            {/* LIVE SYNC STRIP */}
            <div className="sh-modal-sync-strip">
              <div className="sh-sync-status">
                <span className="sh-pulse-dot" />

                <strong>
                  {loadingOrder
                    ? 'SYNCING ORDER...'
                    : 'LIVE ORDER TRACKING'}
                </strong>
              </div>

              <span>
                {lastUpdated
                  ? `Updated ${formatTime(lastUpdated.toISOString())}`
                  : 'Connecting'}
              </span>
            </div>

            {trackingError && (
              <div className="sh-error-alert in-modal">
                {trackingError}
              </div>
            )}

            {/* SCROLLABLE BODY */}
            <div className="sh-modal-body">

              {/* =========================================
                  PREPARATION TIMER / ETA CARD
              ========================================= */}
              <div
                className={`sh-eta-banner ${
                  isDelayed ? 'is-delayed' : ''
                }`}
              >
                <div className="sh-eta-bolt">
                  {isCompleted ? (
                    <CheckCircle2 size={20} />
                  ) : isReady ? (
                    <PackageCheck size={20} />
                  ) : isCancelled ? (
                    <X size={20} />
                  ) : (
                    <Zap size={20} />
                  )}
                </div>

                <div className="sh-eta-copy">
                  <small>
                    {isCompleted
                      ? 'ORDER COMPLETED'
                      : isReady
                        ? 'FOOD READY'
                        : isCancelled
                          ? 'ORDER CANCELLED'
                          : 'FOOD PREPARATION TIMER'}
                  </small>

                  <strong>
                    {isCompleted
                      ? 'Enjoy your meal!'
                      : isReady
                        ? 'Your food is ready!'
                        : isCancelled
                          ? 'Order cancelled'
                          : isDelayed
                            ? 'Taking longer than expected'
                            : isValidEstimate
                              ? formatCountdown(remainingSeconds || 0)
                              : `${selectedOrder.estimatedMinutes || 15} minutes`}
                  </strong>

                  <p>
                    {isCompleted
                      ? 'Thank you for dining with Shri Hari!'
                      : isReady
                        ? 'Your food is ready to be served. Enjoy!'
                        : isCancelled
                          ? 'Please contact restaurant staff if you need assistance.'
                          : isDelayed
                            ? `Estimated ready time was ${formatTime(
                                estimatedTime?.toISOString()
                              )}. Delayed by ${formatDelay(
                                Math.abs(remainingSeconds || 0)
                              )}.`
                            : isValidEstimate
                              ? `Expected ready at ${formatTime(
                                  estimatedTime?.toISOString()
                                )}`
                              : 'Prepared fresh on order'}
                  </p>

                  {!isCompleted &&
                    !isReady &&
                    !isCancelled &&
                    isValidEstimate && (
                      <p>
                        <Clock3
                          size={12}
                          style={{
                            display: 'inline',
                            verticalAlign: 'middle',
                            marginRight: 5,
                          }}
                        />
                        Timer started when you placed your order.
                      </p>
                    )}
                </div>
              </div>

              {/* STATUS & PAYMENT GRID */}
              <div className="sh-status-summary-grid">
                <div className="sh-mini-stat-card">
                  <span>ORDER STATUS</span>
                  <strong>{selectedOrder.status}</strong>
                </div>

                <div
                  className={`sh-mini-stat-card pay-${paymentStatus.toLowerCase()}`}
                >
                  <span>PAYMENT</span>
                  <strong>{paymentStatus}</strong>
                </div>
              </div>

              {/* VERTICAL PROGRESS TIMELINE */}
              <div className="sh-section-card">
                <div className="sh-section-head">
                  <div>
                    <span className="sh-micro-label">
                      YOUR ORDER
                    </span>

                    <h3>Order progress</h3>
                  </div>

                  <span className="sh-count-pill">
                    {currentStatusIndex >= 0
                      ? `${currentStatusIndex + 1}/${STATUS_STEPS.length}`
                      : 'Updating'}
                  </span>
                </div>

                <div className="sh-steps-list">
                  {STATUS_STEPS.map((step, index) => {
                    const Icon = step.icon;

                    const historyEntry = getStepHistory(
                      selectedOrder,
                      step.aliases
                    );

                    const isDone =
                      currentStatusIndex >= index &&
                      currentStatusIndex !== -1;

                    const isCurrent = currentStatusIndex === index;

                    return (
                      <div
                        className={`sh-step-row ${isDone ? 'is-done' : ''} ${
                          isCurrent ? 'is-current' : ''
                        }`}
                        key={step.title}
                      >
                        <div className="sh-step-rail">
                          <div className="sh-step-icon">
                            <Icon size={16} />
                          </div>

                          {index !== STATUS_STEPS.length - 1 && (
                            <span
                              className={`sh-step-line ${
                                currentStatusIndex > index
                                  ? 'filled'
                                  : ''
                              }`}
                            />
                          )}
                        </div>

                        <div className="sh-step-body">
                          <div className="sh-step-top">
                            <strong>{step.title}</strong>

                            {isCurrent && (
                              <span className="sh-now-badge">
                                NOW
                              </span>
                            )}

                            {historyEntry && (
                              <time>
                                {formatTime(historyEntry.at)}
                              </time>
                            )}
                          </div>

                          <p>
                            {historyEntry?.note || step.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {currentStatusIndex === -1 && (
                    <div className="sh-custom-status">
                      <Radio size={18} />

                      <div>
                        <strong>{selectedOrder.status}</strong>
                        <p>Your order status has been updated.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ORDER ITEMS */}
              <div className="sh-section-card">
                <div className="sh-section-head">
                  <div>
                    <span className="sh-micro-label">
                      YOUR PURCHASE
                    </span>

                    <h3>Order summary</h3>
                  </div>

                  <span className="sh-count-pill">
                    {selectedOrder.items?.length || 0} items
                  </span>
                </div>

                <div className="sh-receipt-items">
                  {selectedOrder.items?.map((item, index) => (
                    <div
                      className="sh-receipt-item"
                      key={`${item.name}-${index}`}
                    >
                      {hasValidImage(item.image) ? (
                        <img src={item.image} alt={item.name} />
                      ) : (
                        <div className="sh-receipt-thumb-fallback">
                          <UtensilsCrossed size={17} />
                        </div>
                      )}

                      <div className="sh-receipt-item-info">
                        <strong>{item.name}</strong>

                        <small>
                          {item.size || 'Full'} · Qty{' '}
                          {getItemQuantity(item)}
                        </small>
                      </div>

                      <b>
                        ₹
                        {(
                          getItemPrice(item) *
                          getItemQuantity(item)
                        ).toFixed(2)}
                      </b>
                    </div>
                  ))}
                </div>

                <div className="sh-receipt-total">
                  <span>
                    {paymentReceived ? 'Total paid' : 'Order total'}
                  </span>

                  <strong>
                    ₹{Number(selectedOrder.total || 0).toFixed(2)}
                  </strong>
                </div>
              </div>
            </div>

            {/* FOOTER */}
            <div className="sh-modal-footer">
              <div>
                <span>Need help with your order?</span>
                <small>Contact the restaurant staff.</small>
              </div>

              <button
                type="button"
                className="sh-done-btn"
                onClick={closeTracking}
              >
                Done
                <CheckCircle2 size={16} />
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
