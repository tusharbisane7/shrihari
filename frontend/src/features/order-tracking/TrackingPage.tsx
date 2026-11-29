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
} from 'lucide-react';

import SectionTitle from '../../components/SectionTitle';
import { customerRequest } from '../../utils/session';

import './TrackingPage.scss';

interface Order {
  _id: string;
  orderNumber: string;
  customerName?: string;
  tableNumber: string;
  items: {
    name: string;
    size?: string;
    quantity: number;
    unitPrice?: number;
    image?: string;
  }[];
  total: number;
  status: string;
  paymentStatus?: string;
  estimatedMinutes?: number;
  estimatedReadyAt?: string;
  createdAt?: string;
  statusHistory: {
    status: string;
    at: string;
    note?: string;
  }[];
}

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

function formatTime(date?: string) {
  if (!date) return '';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return '';

  return parsed.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(date?: string) {
  if (!date) return '';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return '';

  return parsed.toLocaleString([], {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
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
  const normalized = status?.toLowerCase();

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

export default function TrackingPage() {
  const { id } = useParams<{ id: string }>();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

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

        if (!response.ok || !data.success || !data.order) {
          throw new Error(data.message || 'Unable to find this order.');
        }

        setOrder(data.order);
        setLastUpdated(new Date());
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
    loadOrder();

    const interval = window.setInterval(() => {
      loadOrder(true);
    }, 15000);

    return () => window.clearInterval(interval);
  }, [loadOrder]);

  const currentIndex = order ? getCurrentStep(order.status) : -1;

  const completed =
    currentIndex === 4 || order?.status?.toLowerCase() === 'completed';

  const cancelled =
    order?.status?.toLowerCase().includes('cancel') ||
    order?.status?.toLowerCase().includes('reject');

  const estimate = order?.estimatedReadyAt
    ? new Date(order.estimatedReadyAt)
    : null;

  const validEstimate = estimate && !Number.isNaN(estimate.getTime());

  const paymentStatus = order?.paymentStatus || 'Pending';

  const statusClass = order ? getStatusClass(order.status) : '';

  const hasValidImage = (img?: string) =>
    Boolean(img && img.trim() && !img.includes('placehold.co'));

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
          Back to orders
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
            onClick={() => loadOrder(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={17}
              className={refreshing ? 'spin' : ''}
            />

            {refreshing ? 'Checking...' : 'Try again'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrap tracking-page">
      {/* BACK LINK */}
      <Link to="/history" className="back-link tracking-back-link">
        <ArrowLeft size={16} strokeWidth={2.5} />
        All orders
      </Link>

      {/* PAGE HEADING */}
      <div className="tracking-page-heading">
        <SectionTitle
          title="Track your order"
          description={`Order ${order.orderNumber} · Live kitchen sync`}
        />

        <div className="tracking-live-pill">
          <span className="tracking-live-dot" />
          LIVE TRACKING
        </div>
      </div>

      <section className="tracking-container">
        {/* BLINKIT GOLDEN-AMBER ORDER HEADER */}
        <header className="tracking-header">
          <div className="header-ambient-orb" aria-hidden="true" />

          <div className="tracking-order-identity">
            <span className="tracking-eyebrow">ORDER NUMBER</span>

            <h2>{order.orderNumber}</h2>

            <div className="tracking-order-meta">
              <span className="table-tag">
                <Utensils size={12} />
                Table {order.tableNumber}
              </span>

              {order.createdAt && (
                <span>
                  <Clock3 size={12} />
                  {formatDate(order.createdAt)}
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
                  {lastUpdated
                    ? formatTime(lastUpdated.toISOString())
                    : 'Live'}
                </small>
              </div>
            </div>

            <button
              type="button"
              className="tracking-refresh"
              onClick={() => loadOrder(true)}
              disabled={refreshing}
              aria-label="Refresh order"
              title="Refresh order"
            >
              <RefreshCw
                size={16}
                className={refreshing ? 'spin' : ''}
              />
            </button>
          </div>
        </header>

        {/* CURRENT STATUS BANNER */}
        <div className={`tracking-status-banner ${statusClass}`}>
          <div className="tracking-status-icon">
            {completed ? (
              <CheckCircle2 size={22} />
            ) : cancelled ? (
              <ReceiptText size={22} />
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
                  ? 'Please contact restaurant staff for assistance.'
                  : 'Our kitchen is actively preparing your order.'}
            </p>
          </div>

          <div className="tracking-status-live">
            <span className="tracking-live-dot" />
            {completed || cancelled ? 'Updated' : 'Active'}
          </div>
        </div>

        {/* ESTIMATED READY TIME CARD */}
        <div className="tracking-eta">
          <div className="eta-icon">
            <Zap size={21} />
          </div>

          <div className="eta-content">
            <small>
              {completed ? 'ORDER COMPLETED' : 'ESTIMATED SERVE TIME'}
            </small>

            <strong>
              {completed
                ? 'Enjoy your meal!'
                : validEstimate
                  ? formatTime(estimate!.toISOString())
                  : `${order.estimatedMinutes || 15} minutes`}
            </strong>

            <p>
              {completed
                ? 'Served fresh at your table.'
                : validEstimate
                  ? `Estimated at ${estimate!.toLocaleString()}`
                  : 'Freshly prepared on order'}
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
              paymentStatus.toLowerCase() === 'paid' ||
              paymentStatus.toLowerCase() === 'verified'
                ? 'paid'
                : 'pending'
            }`}
          >
            {paymentStatus}
          </span>
        </div>

        {/* ORDER TIMELINE */}
        {!cancelled && (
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
                  ?.filter((entry) => entry.status === step.title)
                  .slice(-1)[0];

                const isDone =
                  currentIndex >= index && currentIndex !== -1;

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

                        {isCurrent && (
                          <span className="timeline-pulse" />
                        )}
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
                          <span className="timeline-active-label">
                            CURRENT
                          </span>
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
              <span className="tracking-section-eyebrow">
                WHAT YOU ORDERED
              </span>
              <h3>Order summary</h3>
            </div>

            <span className="tracking-item-count">
              {order.items?.length || 0} dishes
            </span>
          </div>

          <div className="tracking-items-list">
            {order.items?.map((item, index) => (
              <div
                className="tracking-item"
                key={`${item.name}-${index}`}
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

                <b>
                  ₹
                  {(
                    Number(item.unitPrice || 0) *
                    Number(item.quantity || 1)
                  ).toLocaleString('en-IN')}
                </b>
              </div>
            ))}
          </div>

          <div className="tracking-total">
            <span>Total paid</span>
            <strong>
              ₹{Number(order.total).toLocaleString('en-IN')}
            </strong>
          </div>
        </div>

        {/* FOOTER NOTE */}
        <div className="tracking-footer-note">
          <ShieldCheck size={17} />
          <span>
            Keep this page open for live kitchen updates — refreshes
            automatically every 15 seconds.
          </span>
        </div>
      </section>
    </div>
  );
}