
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Users,
  RefreshCw,
  Search,
  Clock3,
  ShoppingBag,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Timer,
  CalendarDays,
  Hash,
  Utensils,
  XCircle,
} from 'lucide-react';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';

import './CustomerSessionsPage.scss';

// =====================================================
// TYPES
// =====================================================

type SessionStatus = 'active' | 'ordered' | 'expired';

interface CustomerSession {
  _id: string;
  sessionId: string;
  name: string;
  tableNumber: string;

  startedAt?: string | null;
  expiresAt: string;

  status: SessionStatus;

  orderCount: number;
  totalAmount: number;

  orderedAt?: string | null;

  createdAt?: string;
  updatedAt?: string;

  isExpired?: boolean;
}

type FilterStatus = 'all' | SessionStatus;

interface SessionsApiResponse {
  success?: boolean;
  sessions?: CustomerSession[];

  summary?: {
    total?: number;
    active?: number;
    ordered?: number;
    expired?: number;
    totalOrders?: number;
    totalRevenue?: number;
  };
}

// =====================================================
// HELPERS
// =====================================================

/**
 * Older sessions might not have startedAt.
 * MongoDB timestamps provide createdAt as fallback.
 */
function getSessionStartedAt(
  session: CustomerSession
): string | null {
  return session.startedAt || session.createdAt || null;
}

/**
 * Safely convert a date to milliseconds.
 */
function getTimestamp(value?: string | null): number {
  if (!value) return 0;

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
}

/**
 * Determine current session status.
 *
 * Expiration always takes priority.
 */
function getSessionStatus(
  session: CustomerSession
): SessionStatus {
  const expiry = getTimestamp(session.expiresAt);

  if (expiry > 0 && expiry <= Date.now()) {
    return 'expired';
  }

  if (
    Number(session.orderCount || 0) > 0 ||
    session.status === 'ordered'
  ) {
    return 'ordered';
  }

  return 'active';
}

/**
 * Format date.
 */
function formatDate(value?: string | null) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format time.
 */
function formatTime(value?: string | null) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Format date and time.
 */
function formatDateTime(value?: string | null) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return `${formatDate(value)} · ${formatTime(value)}`;
}

/**
 * Format Indian currency.
 */
function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

/**
 * Remaining session validity.
 */
function getRemainingTime(expiresAt: string) {
  const expiry = getTimestamp(expiresAt);

  if (!expiry) return 'Unknown';

  const difference = expiry - Date.now();

  if (difference <= 0) {
    return 'Expired';
  }

  const hours = Math.floor(
    difference / (1000 * 60 * 60)
  );

  const minutes = Math.floor(
    (difference % (1000 * 60 * 60)) /
      (1000 * 60)
  );

  if (hours > 0) {
    return `${hours}h ${minutes}m remaining`;
  }

  return `${minutes}m remaining`;
}

// =====================================================
// COMPONENT
// =====================================================

export default function CustomerSessionsPage() {
  const [sessions, setSessions] = useState<CustomerSession[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState('');

  const [search, setSearch] = useState('');

  const [filter, setFilter] =
    useState<FilterStatus>('all');

  const [selectedSession, setSelectedSession] =
    useState<CustomerSession | null>(null);

  // ===================================================
  // FETCH SESSIONS
  // ===================================================

  const fetchSessions = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError('');

        const data = await api<
          CustomerSession[] | SessionsApiResponse
        >('/orders/sessions/admin');

        let sessionList: CustomerSession[] = [];

        if (Array.isArray(data)) {
          sessionList = data;
        } else if (Array.isArray(data?.sessions)) {
          sessionList = data.sessions;
        }

        setSessions(sessionList);

        // Keep an open details modal synchronized
        // with the latest server response.
        setSelectedSession((current) => {
          if (!current) return null;

          const updated = sessionList.find(
            (session) =>
              session.sessionId === current.sessionId
          );

          return updated || null;
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Something went wrong while loading sessions.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  // ===================================================
  // INITIAL LOAD + AUTO REFRESH
  // ===================================================

  useEffect(() => {
    fetchSessions();

    const interval = window.setInterval(() => {
      fetchSessions(true);
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, [fetchSessions]);

  // ===================================================
  // CLOSE MODAL WITH ESCAPE
  // ===================================================

  useEffect(() => {
    if (!selectedSession) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedSession(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener(
        'keydown',
        handleKeyDown
      );
    };
  }, [selectedSession]);

  // ===================================================
  // FILTER + SEARCH
  // ===================================================

  const filteredSessions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return sessions
      .filter((session) => {
        const status = getSessionStatus(session);

        const matchesStatus =
          filter === 'all' || status === filter;

        const matchesSearch =
          !query ||
          (session.name || '')
            .toLowerCase()
            .includes(query) ||
          (session.tableNumber || '')
            .toLowerCase()
            .includes(query) ||
          (session.sessionId || '')
            .toLowerCase()
            .includes(query);

        return matchesStatus && matchesSearch;
      })
      .sort((a, b) => {
        const dateA = getTimestamp(
          getSessionStartedAt(a)
        );

        const dateB = getTimestamp(
          getSessionStartedAt(b)
        );

        return dateB - dateA;
      });
  }, [sessions, search, filter]);

  // ===================================================
  // STATISTICS
  // ===================================================

  const stats = useMemo(() => {
    const active = sessions.filter(
      (session) =>
        getSessionStatus(session) === 'active'
    ).length;

    const ordered = sessions.filter(
      (session) =>
        getSessionStatus(session) === 'ordered'
    ).length;

    const expired = sessions.filter(
      (session) =>
        getSessionStatus(session) === 'expired'
    ).length;

    const totalOrders = sessions.reduce(
      (sum, session) =>
        sum + Number(session.orderCount || 0),
      0
    );

    const totalRevenue = sessions.reduce(
      (sum, session) =>
        sum + Number(session.totalAmount || 0),
      0
    );

    return {
      total: sessions.length,
      active,
      ordered,
      expired,
      totalOrders,
      totalRevenue,
    };
  }, [sessions]);

  // ===================================================
  // STATUS LABEL
  // ===================================================

  const statusLabel = (status: SessionStatus) => {
    if (status === 'active') return 'Active';

    if (status === 'ordered') return 'Ordered';

    return 'Expired';
  };

  // ===================================================
  // COMPONENT UI
  // ===================================================

  return (
    <div className="customer-sessions-page">

      {/* PAGE HEADER */}

      <div className="sessions-page-header">
        <div className="sessions-heading">
          <div className="sessions-heading-icon">
            <Users size={22} />
          </div>

          <SectionTitle
            eyebrow="CUSTOMER MANAGEMENT"
            title="Customer Sessions"
            description="Monitor table QR sessions, customer activity and order history."
          />
        </div>

        <button
          type="button"
          className="sessions-refresh-button"
          onClick={() => fetchSessions(true)}
          disabled={refreshing}
        >
          <RefreshCw
            size={15}
            className={
              refreshing ? 'sessions-spin' : ''
            }
          />

          <span>
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </span>
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div className="sessions-error" role="alert">
          <AlertCircle size={17} />

          <span>{error}</span>

          <button
            type="button"
            onClick={() => fetchSessions(true)}
            aria-label="Retry"
          >
            Retry
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <div className="sessions-stats-grid">

        <div className="sessions-stat-card">
          <div className="sessions-stat-top">
            <span>Total Sessions</span>

            <div className="sessions-stat-icon purple">
              <Users size={18} />
            </div>
          </div>

          <strong>{stats.total}</strong>

          <small>All recorded sessions</small>
        </div>

        <div className="sessions-stat-card">
          <div className="sessions-stat-top">
            <span>Active Sessions</span>

            <div className="sessions-stat-icon green">
              <Timer size={18} />
            </div>
          </div>

          <strong>{stats.active}</strong>

          <small>Awaiting first order</small>
        </div>

        <div className="sessions-stat-card">
          <div className="sessions-stat-top">
            <span>Ordered Sessions</span>

            <div className="sessions-stat-icon blue">
              <CheckCircle2 size={18} />
            </div>
          </div>

          <strong>{stats.ordered}</strong>

          <small>At least one order placed</small>
        </div>

        <div className="sessions-stat-card">
          <div className="sessions-stat-top">
            <span>Expired Sessions</span>

            <div className="sessions-stat-icon orange">
              <Clock3 size={18} />
            </div>
          </div>

          <strong>{stats.expired}</strong>

          <small>Session validity ended</small>
        </div>

        <div className="sessions-stat-card">
          <div className="sessions-stat-top">
            <span>Total Orders</span>

            <div className="sessions-stat-icon cyan">
              <ShoppingBag size={18} />
            </div>
          </div>

          <strong>{stats.totalOrders}</strong>

          <small>Orders from all sessions</small>
        </div>

        <div className="sessions-stat-card">
          <div className="sessions-stat-top">
            <span>Total Order Value</span>

            <div className="sessions-stat-icon gold">
              <IndianRupee size={18} />
            </div>
          </div>

          <strong className="sessions-revenue-value">
            {formatCurrency(stats.totalRevenue)}
          </strong>

          <small>Value of recorded orders</small>
        </div>

      </div>

      {/* SESSION TABLE */}

      <section className="sessions-table-section">

        <div className="sessions-table-header">
          <div>
            <h2>Session Activity</h2>

            <p>
              {filteredSessions.length} session
              {filteredSessions.length === 1
                ? ''
                : 's'}{' '}
              found
            </p>
          </div>

          <span className="sessions-live-badge">
            <span className="sessions-live-dot" />

            <span>Auto sync: 30s</span>
          </span>
        </div>

        {/* FILTERS */}

        <div className="sessions-toolbar">

          <div className="sessions-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search customer, table or session ID..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <XCircle size={16} />
              </button>
            )}
          </div>

          <div className="sessions-filter-tabs">
            {(
              [
                'all',
                'active',
                'ordered',
                'expired',
              ] as FilterStatus[]
            ).map((status) => (
              <button
                key={status}
                type="button"
                className={
                  filter === status ? 'selected' : ''
                }
                onClick={() => setFilter(status)}
              >
                {status === 'all'
                  ? 'All'
                  : statusLabel(status)}
              </button>
            ))}
          </div>

        </div>

        {/* LOADING / EMPTY / TABLE */}

        {loading ? (
          <div className="sessions-loading">
            <RefreshCw
              size={24}
              className="sessions-spin"
            />

            <span>Loading customer sessions...</span>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="sessions-empty">

            <div className="sessions-empty-icon">
              <Users size={28} />
            </div>

            <h3>No sessions found</h3>

            <p>
              {search || filter !== 'all'
                ? 'Try changing your search or status filter.'
                : 'Customer sessions will appear here when customers scan a table QR code.'}
            </p>

            {(search || filter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilter('all');
                }}
              >
                Clear filters
              </button>
            )}

          </div>
        ) : (
          <div className="sessions-table-scroll">

            <table className="sessions-table">

              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Table</th>
                  <th>Session Started</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th>Orders</th>
                  <th>Order Value</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {filteredSessions.map((session) => {
                  const status =
                    getSessionStatus(session);

                  const safeName =
                    session.name || 'Guest';

                  const startedAt =
                    getSessionStartedAt(session);

                  return (
                    <tr
                      key={
                        session._id || session.sessionId
                      }
                    >

                      {/* CUSTOMER */}

                      <td>
                        <div className="sessions-customer-cell">

                          <div className="sessions-avatar">
                            {safeName
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div>
                            <strong>{safeName}</strong>

                            <small>
                              ID:{' '}
                              {(session.sessionId || '')
                                .slice(0, 12)}
                              ...
                            </small>
                          </div>

                        </div>
                      </td>

                      {/* TABLE */}

                      <td>
                        <span className="sessions-table-number">
                          <Utensils size={13} />

                          <span>
                            {session.tableNumber || '-'}
                          </span>
                        </span>
                      </td>

                      {/* SESSION STARTED */}

                      <td>
                        <div className="sessions-date-cell">

                          <strong>
                            {formatDate(startedAt)}
                          </strong>

                          <small>
                            {formatTime(startedAt)}
                          </small>

                        </div>
                      </td>

                      {/* SESSION EXPIRES */}

                      <td>
                        <div className="sessions-date-cell">

                          <strong>
                            {formatDate(session.expiresAt)}
                          </strong>

                          <small>
                            {status === 'expired'
                              ? 'Validity ended'
                              : getRemainingTime(
                                  session.expiresAt
                                )}
                          </small>

                        </div>
                      </td>

                      {/* STATUS */}

                      <td>
                        <span
                          className={`sessions-status ${status}`}
                        >
                          {status === 'active' && (
                            <Timer size={13} />
                          )}

                          {status === 'ordered' && (
                            <CheckCircle2 size={13} />
                          )}

                          {status === 'expired' && (
                            <AlertCircle size={13} />
                          )}

                          <span>
                            {statusLabel(status)}
                          </span>
                        </span>
                      </td>

                      {/* ORDERS */}

                      <td>
                        <span className="sessions-order-count">
                          <ShoppingBag size={13} />

                          <span>
                            {session.orderCount || 0}
                          </span>
                        </span>
                      </td>

                      {/* ORDER VALUE */}

                      <td>
                        <strong className="sessions-amount">
                          {formatCurrency(
                            session.totalAmount || 0
                          )}
                        </strong>
                      </td>

                      {/* DETAILS */}

                      <td>
                        <button
                          type="button"
                          className="sessions-view-button"
                          onClick={() =>
                            setSelectedSession(session)
                          }
                        >
                          View
                        </button>
                      </td>

                    </tr>
                  );
                })}
              </tbody>

            </table>

          </div>
        )}

      </section>

      {/* SESSION DETAILS MODAL */}

      {selectedSession && (
        <div
          className="sessions-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget
            ) {
              setSelectedSession(null);
            }
          }}
        >

          <div
            className="sessions-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-modal-title"
          >

            {/* MODAL HEADER */}

            <div className="sessions-modal-header">

              <div>
                <span className="sessions-eyebrow">
                  SESSION INFORMATION
                </span>

                <h2 id="session-modal-title">
                  Customer Details
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedSession(null)
                }
                aria-label="Close details"
              >
                <XCircle size={20} />
              </button>

            </div>

            {/* CUSTOMER */}

            <div className="sessions-modal-customer">

              <div className="sessions-modal-avatar">
                {(selectedSession.name || 'G')
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div>
                <h3>
                  {selectedSession.name || 'Guest'}
                </h3>

                <span>
                  Table {selectedSession.tableNumber || '-'}
                </span>
              </div>

              <span
                className={`sessions-status ${getSessionStatus(
                  selectedSession
                )}`}
              >
                {statusLabel(
                  getSessionStatus(selectedSession)
                )}
              </span>

            </div>

            {/* SESSION DETAILS */}

            <div className="sessions-detail-grid">

              <div className="sessions-detail-item">
                <span>
                  <Hash size={13} />
                  <span>Session ID</span>
                </span>

                <strong className="sessions-session-id">
                  {selectedSession.sessionId || '—'}
                </strong>
              </div>

              <div className="sessions-detail-item">
                <span>
                  <CalendarDays size={13} />
                  <span>Started At</span>
                </span>

                <strong>
                  {formatDateTime(
                    getSessionStartedAt(
                      selectedSession
                    )
                  )}
                </strong>
              </div>

              <div className="sessions-detail-item">
                <span>
                  <Clock3 size={13} />
                  <span>Expires At</span>
                </span>

                <strong>
                  {formatDateTime(
                    selectedSession.expiresAt
                  )}
                </strong>
              </div>

              <div className="sessions-detail-item">
                <span>
                  <ShoppingBag size={13} />
                  <span>Total Orders</span>
                </span>

                <strong>
                  {selectedSession.orderCount || 0}
                </strong>
              </div>

              <div className="sessions-detail-item">
                <span>
                  <IndianRupee size={13} />
                  <span>Total Order Value</span>
                </span>

                <strong>
                  {formatCurrency(
                    selectedSession.totalAmount || 0
                  )}
                </strong>
              </div>

              <div className="sessions-detail-item">
                <span>
                  <CheckCircle2 size={13} />
                  <span>First Order</span>
                </span>

                <strong>
                  {selectedSession.orderedAt
                    ? formatDateTime(
                        selectedSession.orderedAt
                      )
                    : 'No order placed'}
                </strong>
              </div>

            </div>

            {/* MODAL FOOTER */}

            <div className="sessions-modal-footer">

              <p>
                Session records are retained for historical reporting.
              </p>

              <button
                type="button"
                onClick={() =>
                  setSelectedSession(null)
                }
              >
                Close
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}
