import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
  Clock3,
  CheckCircle2,
  ChefHat,
  PackageCheck,
  RefreshCw,
  Utensils,
  ShieldCheck,
  Radio,
  ReceiptText,
  ArrowLeft,
  Zap,
  UtensilsCrossed,
  AlertCircle,
} from 'lucide-react';

import SectionTitle from '../../components/SectionTitle';
import { customerRequest } from '../../utils/session';

import './TrackingPage.scss';

// =====================================================
// TYPES
// =====================================================

interface OrderItem {
  name: string;
  size?: string;
  quantity: number;
  unitPrice?: number;
  image?: string;
  prepMinutes?: number;
}

interface StatusHistoryEntry {
  status: string;
  at: string;
  note?: string;
}

interface Order {
  _id: string;
  orderNumber: string;
  customerName?: string;
  tableNumber: string;
  items: OrderItem[];
  total: number;
  status: string;
  paymentStatus?: string;
  estimatedMinutes?: number;
  estimatedReadyAt?: string;
  createdAt?: string;
  statusHistory: StatusHistoryEntry[];
}

// =====================================================
// ORDER STEPS
// =====================================================

const STEPS = [
  {
    title: 'Payment verification',
    description: 'Your payment is being verified.',
    icon: Clock3,
  },
  {
    title: 'Order confirmed',
    description: 'Your order has been accepted.',
    icon: CheckCircle2,
  },
  {
    title: 'Preparing',
    description: 'The kitchen is preparing your food.',
    icon: ChefHat,
  },
  {
    title: 'Ready for pickup',
    description: 'Your food is ready to serve.',
    icon: PackageCheck,
  },
  {
    title: 'Completed',
    description: 'Your order has been completed.',
    icon: Utensils,
  },
];

// =====================================================
// HELPERS
// =====================================================

function parseDate(date?: string) {
  if (!date) return null;
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatTime(date?: string) {
  const parsed = parseDate(date);
  if (!parsed) return '';

  return parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(date?: string) {
  const parsed = parseDate(date);
  if (!parsed) return '';

  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatCurrency(amount: number) {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;
}

function getRemainingSeconds(readyAt: Date | null, currentTime: number) {
  if (!readyAt) return null;
  return Math.ceil((readyAt.getTime() - currentTime) / 1000);
}

function formatCountdown(seconds: number) {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(
    remainingSeconds
  ).padStart(2, '0')}`;
}

function formatDelay(seconds: number) {
  const minutes = Math.ceil(Math.max(0, seconds) / 60);
  if (minutes <= 0) return 'Less than a minute';
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

function getCurrentStep(status: string) {
  const normalized = status?.trim().toLowerCase();

  const statusMap: Record<string, number> = {
    pending: 0,
    'payment pending': 0,
    'payment verification': 0,
    'payment verifying': 0,
    'payment submitted': 0,

    confirmed: 1,
    'order confirmed': 1,
    accepted: 1,

    preparing: 2,
    'in preparation': 2,
    'being prepared': 2,

    ready: 3,
    'ready for pickup': 3,
    'ready for serving': 3,

    completed: 4,
    delivered: 4,
  };

  return statusMap[normalized] ?? -1;
}

function getStatusClass(status: string) {
  const normalized = status?.toLowerCase() || '';

  if (
    normalized.includes('cancel') ||
    normalized.includes('reject') ||
    normalized.includes('fail')
  ) {
    return 'status-danger';
  }

  if (normalized.includes('complete') || normalized.includes('deliver')) {
    return 'status-success';
  }

  if (normalized.includes('ready')) {
    return 'status-ready';
  }

  return 'status-progress';
}

function hasValidImage(img?: string) {
  return Boolean(img && img.trim() && !img.includes('placehold.co'));
}

// =====================================================
// COMPONENT
// =====================================================

export default function TrackingPage() {
  const { id } = useParams<{ id: string }>();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  const loadOrder = useCallback(
    async (manual = false) => {
      if (!id) {
        setError('Invalid order number.');
        setLoading(false);
        return;
      }

      try {
        if (manual) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError('');

        const response = await customerRequest(
          `/orders/mine/${encodeURIComponent(id)}`
        );

        const data = await response.json();

        if (!response.ok || !data?.success || !data?.order) {
          throw new Error(data?.message || 'Unable to find this order.');
        }

        setOrder(data.order);
        setLastUpdated(new Date());
        setCurrentTime(Date.now());
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to load order.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    void loadOrder();

    const interval = window.setInterval(() => {
      void loadOrder(true);
    }, 15000);

    return () => window.clearInterval(interval);
  }, [loadOrder]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  // ===================================================
  // DERIVED ORDER INFORMATION
  // ===================================================

  const currentIndex = order ? getCurrentStep(order.status) : -1;
  const normalizedStatus = order?.status?.trim().toLowerCase() || '';

  const completed =
    currentIndex === 4 ||
    normalizedStatus === 'completed' ||
    normalizedStatus === 'delivered';

  const ready = currentIndex === 3 || completed;

  const cancelled =
    normalizedStatus.includes('cancel') || normalizedStatus.includes('reject');

  const failed = normalizedStatus.includes('fail');
  const stopped = cancelled || failed;

  const estimate = parseDate(order?.estimatedReadyAt);
  const remainingSeconds = getRemainingSeconds(estimate, currentTime);

  const delayed =
    remainingSeconds !== null &&
    remainingSeconds <= 0 &&
    !ready &&
    !stopped;

  const paymentStatus = order?.paymentStatus || 'Pending';
  const normalizedPayment = paymentStatus.trim().toLowerCase();

  const paymentReceived = ['paid', 'received', 'verified'].includes(
    normalizedPayment
  );

  const statusClass = order ? getStatusClass(order.status) : '';
  const preparationMinutes = order?.estimatedMinutes ?? 15;

  // ===================================================
  // LOADING & ERROR STATES
  // ===================================================

  if (loading) {
    return (
      <div className="page-wrap tracking-page">
        <SectionTitle
          title="Track your order"
          description="Getting your latest order details."
        />

        <div className="tracking-loading">
          <span className="tracking-loading-spinner">
            <RefreshCw size={22} />
          </span>

          <strong>Loading your order</strong>
          <p>Please wait while we fetch your latest updates.</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="page-wrap tracking-page">
        <Link to="/history" className="back-link tracking-back-link">
          <ArrowLeft size={16} strokeWidth={2.5} />
          <span>Back to orders</span>
        </Link>

        <div className="tracking-error">
          <div className="tracking-error-icon">
            <ReceiptText size={27} />
          </div>

          <h3>Unable to load order</h3>
          <p>{error || 'Order not found.'}</p>

          <button
            type="button"
            className="tracking-primary-btn"
            onClick={() => void loadOrder(true)}
            disabled={refreshing}
          >
            <RefreshCw size={17} className={refreshing ? 'spin' : ''} />
            <span>{refreshing ? 'Checking...' : 'Try again'}</span>
          </button>
        </div>
      </div>
    );
  }

  const readyTimestamp = order.statusHistory
    ?.filter((entry) =>
      ['Ready', 'Ready for pickup', 'Ready for serving', 'Completed'].includes(
        entry.status
      )
    )
    .slice(-1)[0]?.at;

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="page-wrap tracking-page">
      {/* BACK LINK */}
      <Link to="/history" className="back-link tracking-back-link">
        <ArrowLeft size={16} strokeWidth={2.5} />
        <span>All orders</span>
      </Link>

      {/* PAGE HEADING */}
      <div className="tracking-page-heading">
        <SectionTitle
          title="Track your order"
          description={`Order ${order.orderNumber} · Live kitchen sync`}
        />

        <div className="tracking-live-pill">
          <span className="tracking-live-dot" />
          <span>LIVE TRACKING</span>
        </div>
      </div>

      <section className="tracking-container">
        {/* ORDER HEADER */}
        <header className="tracking-header">
          <div className="header-ambient-orb" aria-hidden="true" />

          <div className="tracking-order-identity">
            <span className="tracking-eyebrow">ORDER NUMBER</span>
            <h2>{order.orderNumber}</h2>

            <div className="tracking-order-meta">
              <span className="table-tag">
                <Utensils size={12} />
                <span>Table {order.tableNumber}</span>
              </span>

              {order.createdAt && (
                <span>
                  <Clock3 size={12} />
                  <span>{formatDate(order.createdAt)}</span>
                </span>
              )}
            </div>
          </div>

          <div className="tracking-header-actions">
            <div className="tracking-auto-refresh">
              <span className="tracking-live-dot" />

              <div>
                <strong>Auto sync</strong>
                <small>
                  {lastUpdated ? formatTime(lastUpdated.toISOString()) : 'Live'}
                </small>
              </div>
            </div>

            <button
              type="button"
              className="tracking-refresh"
              onClick={() => void loadOrder(true)}
              disabled={refreshing}
              aria-label="Refresh order"
              title="Refresh order"
            >
              <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            </button>
          </div>
        </header>

        {/* CURRENT STATUS */}
        <div className={`tracking-status-banner ${statusClass}`}>
          <div className="tracking-status-icon">
            {completed ? (
              <CheckCircle2 size={22} />
            ) : stopped ? (
              <AlertCircle size={22} />
            ) : (
              <ChefHat size={22} />
            )}
          </div>

          <div className="tracking-status-copy">
            <span>CURRENT ORDER STATUS</span>
            <strong>{order.status}</strong>

            <p>
              {completed
                ? 'Your order is complete. Thank you for dining with Shri Hari!'
                : cancelled
                  ? 'Your order has been cancelled. Please contact restaurant staff for assistance.'
                  : failed
                    ? 'There is an issue with your order. Please contact restaurant staff.'
                    : ready
                      ? 'Your food is ready. Please collect it or enjoy your meal!'
                      : 'Your order is being processed by our restaurant team.'}
            </p>
          </div>

          <div className="tracking-status-live">
            <span className="tracking-live-dot" />
            <span>{completed || stopped ? 'Updated' : 'Active'}</span>
          </div>
        </div>

        {/* PREPARATION COUNTDOWN */}
        <div
          className={`tracking-eta ${delayed ? 'tracking-eta-delayed' : ''} ${
            ready ? 'tracking-eta-ready' : ''
          }`}
        >
          <div className="eta-icon">
            {delayed ? (
              <AlertCircle size={21} />
            ) : ready ? (
              <CheckCircle2 size={21} />
            ) : (
              <Zap size={21} />
            )}
          </div>

          <div className="eta-content">
            <small>
              {completed
                ? 'ORDER COMPLETED'
                : cancelled
                  ? 'ORDER CANCELLED'
                  : failed
                    ? 'ORDER ISSUE'
                    : ready
                      ? 'FOOD READY'
                      : delayed
                        ? 'PREPARATION DELAYED'
                        : 'ESTIMATED PREPARATION TIME'}
            </small>

            <strong
              className={
                !ready && !stopped && !delayed ? 'tracking-countdown-value' : ''
              }
              aria-live="off"
            >
              {completed
                ? 'Enjoy your meal!'
                : cancelled
                  ? 'Cancelled'
                  : failed
                    ? 'Please contact staff'
                    : ready
                      ? 'Ready to serve!'
                      : delayed && remainingSeconds !== null
                        ? `Delayed ${formatDelay(Math.abs(remainingSeconds))}`
                        : remainingSeconds !== null
                          ? formatCountdown(remainingSeconds)
                          : `${preparationMinutes} minutes`}
            </strong>

            <p>
              {completed
                ? 'Thank you for choosing Shri Hari.'
                : cancelled
                  ? 'This order is no longer being prepared.'
                  : failed
                    ? 'Please check with restaurant staff.'
                    : ready
                      ? `Ready at ${formatTime(readyTimestamp) || 'now'}`
                      : delayed
                        ? 'Your estimated ready time has passed. The kitchen is taking additional time.'
                        : 'Time remaining until your estimated ready time.'}
            </p>
          </div>

          <div className="eta-decoration" aria-hidden="true">
            <Clock3 size={42} />
          </div>
        </div>

        {/* PAYMENT STATUS */}
        <div className="tracking-payment-info">
          <div className="tracking-payment-icon">
            <ShieldCheck size={18} />
          </div>

          <div>
            <strong>Payment status</strong>
            <span>UPI reference linked to this table order.</span>
          </div>

          <span
            className={`tracking-payment-badge ${
              paymentReceived ? 'paid' : 'pending'
            }`}
          >
            {paymentStatus}
          </span>
        </div>

        {/* ORDER TIMELINE */}
        {!cancelled && !failed && (
          <div className="tracking-timeline">
            <div className="tracking-section-heading">
              <div>
                <span className="tracking-section-eyebrow">
                  YOUR ORDER JOURNEY
                </span>
                <h3>Order progress</h3>
              </div>

              <Radio size={18} className="radio-pulse" />
            </div>

            <div className="tracking-timeline-list">
              {STEPS.map((step, index) => {
                const Icon = step.icon;

                const historyEntry = order.statusHistory
                  ?.filter(
                    (entry) =>
                      entry.status?.trim().toLowerCase() ===
                      step.title.toLowerCase()
                  )
                  .slice(-1)[0];

                const isDone = currentIndex >= index && currentIndex !== -1;
                const isCurrent = currentIndex === index;

                return (
                  <div
                    className={`timeline-step ${isDone ? 'done' : ''} ${
                      isCurrent ? 'current' : ''
                    }`}
                    key={step.title}
                  >
                    <div className="timeline-track">
                      <div className="timeline-marker">
                        {isDone && !isCurrent ? (
                          <CheckCircle2 size={18} />
                        ) : (
                          <Icon size={18} />
                        )}

                        {isCurrent && <span className="timeline-pulse" />}
                      </div>

                      {index !== STEPS.length - 1 && (
                        <span
                          className={`timeline-connector ${
                            currentIndex > index ? 'filled' : ''
                          }`}
                        />
                      )}
                    </div>

                    <div className="timeline-content">
                      <div className="timeline-title-row">
                        <strong>{step.title}</strong>

                        {historyEntry && (
                          <time>{formatTime(historyEntry.at)}</time>
                        )}

                        {isCurrent && (
                          <span className="timeline-active-label">CURRENT</span>
                        )}
                      </div>

                      <p>{historyEntry?.note || step.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ORDER ITEMS */}
        <div className="tracking-order-items">
          <div className="tracking-section-heading">
            <div>
              <span className="tracking-section-eyebrow">WHAT YOU ORDERED</span>
              <h3>Order summary</h3>
            </div>

            <span className="tracking-item-count">
              {order.items?.length || 0} dishes
            </span>
          </div>

          <div className="tracking-items-list">
            {order.items?.map((item, index) => {
              const lineTotal =
                Number(item.unitPrice || 0) * Number(item.quantity || 1);

              return (
                <div
                  className="tracking-item"
                  key={`${item.name}-${item.size || 'full'}-${index}`}
                >
                  {hasValidImage(item.image) ? (
                    <img src={item.image} alt={item.name} />
                  ) : (
                    <div className="tracking-item-placeholder">
                      <UtensilsCrossed size={18} />
                    </div>
                  )}

                  <div className="tracking-item-info">
                    <strong>{item.name}</strong>
                    <small>
                      {item.size || 'Full'} portion · Qty {item.quantity}
                    </small>
                  </div>

                  <b>{formatCurrency(lineTotal)}</b>
                </div>
              );
            })}
          </div>

          <div className="tracking-total">
            <span>{paymentReceived ? 'Total paid' : 'Order total'}</span>
            <strong>{formatCurrency(Number(order.total))}</strong>
          </div>
        </div>

        {/* FOOTER */}
        <div className="tracking-footer-note">
          <ShieldCheck size={17} />
          <span>
            The countdown updates every second. Order status and kitchen updates
            automatically sync every 15 seconds.
          </span>
        </div>
      </section>
    </div>
  );
}