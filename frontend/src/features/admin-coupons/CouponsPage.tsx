
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TicketPercent,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Copy,
  Check,
  X,
  Sparkles,
  CalendarDays,
  IndianRupee,
  Percent,
  Tag,
  Power,
  AlertCircle,
  CheckCircle2,
  Gift,
  TrendingUp,
  Clock3,
  Hash,
} from 'lucide-react';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';
import './CouponsPage.scss';

// =====================================================
// TYPES
// =====================================================

type DiscountType = 'percentage' | 'flat';

interface Coupon {
  _id: string;
  code: string;
  description?: string;

  discountType: DiscountType;
  discountValue: number;

  minOrderAmount: number;
  maxDiscount?: number | null;

  startsAt: string;
  expiresAt: string;

  usageLimit?: number | null;
  usedCount: number;

  isActive: boolean;

  createdAt?: string;
  updatedAt?: string;
}

interface CouponForm {
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: string;
  minOrderAmount: string;
  maxDiscount: string;
  startsAt: string;
  expiresAt: string;
  usageLimit: string;
  isActive: boolean;
}

interface CouponListResponse {
  success?: boolean;
  coupons?: Coupon[];
  data?: Coupon[];
  message?: string;
}

interface CouponResponse {
  success?: boolean;
  coupon?: Coupon;
  coupons?: Coupon[];
  code?: string;
  message?: string;
}

interface GenerateCodeResponse {
  success?: boolean;
  code?: string;
  couponCode?: string;
  message?: string;
}

const EMPTY_FORM: CouponForm = {
  code: '',
  description: '',
  discountType: 'percentage',
  discountValue: '10',
  minOrderAmount: '0',
  maxDiscount: '50',
  startsAt: '',
  expiresAt: '',
  usageLimit: '',
  isActive: true,
};

// =====================================================
// HELPERS
// =====================================================

function formatCurrency(value: number) {
  return Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  });
}

function formatDate(value?: string) {
  if (!value) return 'Not specified';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Invalid date';

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toDateTimeLocal(value?: string) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return localDate.toISOString().slice(0, 16);
}

function getCouponState(coupon: Coupon) {
  const now = Date.now();
  const startsAt = new Date(coupon.startsAt).getTime();
  const expiresAt = new Date(coupon.expiresAt).getTime();

  if (!coupon.isActive) {
    return {
      label: 'Disabled',
      className: 'disabled',
    };
  }

  if (Number.isFinite(startsAt) && startsAt > now) {
    return {
      label: 'Scheduled',
      className: 'scheduled',
    };
  }

  if (Number.isFinite(expiresAt) && expiresAt <= now) {
    return {
      label: 'Expired',
      className: 'expired',
    };
  }

  if (
    coupon.usageLimit &&
    coupon.usedCount >= coupon.usageLimit
  ) {
    return {
      label: 'Limit reached',
      className: 'limit-reached',
    };
  }

  return {
    label: 'Active',
    className: 'active',
  };
}

function getDiscountLabel(coupon: Coupon) {
  if (coupon.discountType === 'percentage') {
    return `${coupon.discountValue}% OFF`;
  }

  return `₹${formatCurrency(coupon.discountValue)} OFF`;
}

function getUsageLabel(coupon: Coupon) {
  if (!coupon.usageLimit) {
    return `${coupon.usedCount} used · Unlimited`;
  }

  return `${coupon.usedCount} / ${coupon.usageLimit}`;
}

function getLocalDateTime(daysFromNow = 0) {
  const date = new Date();

  date.setDate(date.getDate() + daysFromNow);

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return localDate.toISOString().slice(0, 16);
}

function normalizeCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

// =====================================================
// COMPONENT
// =====================================================

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(
    null
  );

  const [form, setForm] = useState<CouponForm>(EMPTY_FORM);

  const [copiedCode, setCopiedCode] = useState('');

  const [festivalPrefix, setFestivalPrefix] = useState('FEST');
  const [generatedCode, setGeneratedCode] = useState('');

  // =====================================================
  // LOAD COUPONS
  // =====================================================

  const loadCoupons = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) setLoading(true);

      setError('');

      const response = await api<CouponListResponse | Coupon[]>(
        '/coupons/admin'
      );

      let list: Coupon[] = [];

      if (Array.isArray(response)) {
        list = response;
      } else if (Array.isArray(response.coupons)) {
        list = response.coupons;
      } else if (Array.isArray(response.data)) {
        list = response.data;
      }

      setCoupons(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load coupons.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons(true);
  }, [loadCoupons]);

  // =====================================================
  // FORM HANDLING
  // =====================================================

  const updateField = <K extends keyof CouponForm>(
    field: K,
    value: CouponForm[K]
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const openCreateModal = () => {
    setEditingCoupon(null);

    setForm({
      ...EMPTY_FORM,
      startsAt: getLocalDateTime(),
      expiresAt: getLocalDateTime(7),
    });

    setError('');
    setModalOpen(true);
  };

  const openEditModal = (coupon: Coupon) => {
    setEditingCoupon(coupon);

    setForm({
      code: coupon.code,
      description: coupon.description || '',
      discountType: coupon.discountType,
      discountValue: String(coupon.discountValue),
      minOrderAmount: String(coupon.minOrderAmount ?? 0),
      maxDiscount:
        coupon.maxDiscount === null ||
        coupon.maxDiscount === undefined
          ? ''
          : String(coupon.maxDiscount),
      startsAt: toDateTimeLocal(coupon.startsAt),
      expiresAt: toDateTimeLocal(coupon.expiresAt),
      usageLimit:
        coupon.usageLimit === null ||
        coupon.usageLimit === undefined
          ? ''
          : String(coupon.usageLimit),
      isActive: coupon.isActive,
    });

    setError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingCoupon(null);
    setForm(EMPTY_FORM);
  };

  // =====================================================
  // GENERATE RANDOM COUPON CODE
  // =====================================================

  const generateCouponCode = async (prefix?: string) => {
    try {
      setGenerating(true);
      setError('');
      setSuccess('');

      const response = await api<GenerateCodeResponse>(
        '/coupons/admin/generate-code',
        {
          method: 'POST',
          body: JSON.stringify({
            prefix: (prefix || festivalPrefix).trim().toUpperCase(),
          }),
        }
      );

      const code =
        response.code ||
        response.couponCode ||
        response.message?.match(/[A-Z0-9-]{5,30}/)?.[0];

      if (!response.success || !code) {
        throw new Error(
          response.message || 'Unable to generate coupon code.'
        );
      }

      setGeneratedCode(code);
      updateField('code', code);

      return code;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate coupon code.'
      );

      return '';
    } finally {
      setGenerating(false);
    }
  };

  // =====================================================
  // SAVE COUPON
  // =====================================================

  const saveCoupon = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setError('');
      setSuccess('');

      const code = normalizeCode(form.code);
      const discountValue = Number(form.discountValue);
      const minOrderAmount = Number(form.minOrderAmount);
      const maxDiscount =
        form.maxDiscount.trim() === ''
          ? null
          : Number(form.maxDiscount);

      const usageLimit =
        form.usageLimit.trim() === ''
          ? null
          : Number(form.usageLimit);

      const startsAt = new Date(form.startsAt);
      const expiresAt = new Date(form.expiresAt);

      if (!code) {
        throw new Error('Please enter a coupon code.');
      }

      if (!/^[A-Z0-9-]{3,30}$/.test(code)) {
        throw new Error(
          'Coupon code must contain 3–30 letters, numbers or hyphens.'
        );
      }

      if (!Number.isFinite(discountValue) || discountValue <= 0) {
        throw new Error('Enter a valid discount value.');
      }

      if (
        form.discountType === 'percentage' &&
        discountValue > 100
      ) {
        throw new Error('Percentage discount cannot exceed 100%.');
      }

      if (
        !Number.isFinite(minOrderAmount) ||
        minOrderAmount < 0
      ) {
        throw new Error('Enter a valid minimum order amount.');
      }

      if (
        maxDiscount !== null &&
        (!Number.isFinite(maxDiscount) || maxDiscount < 0)
      ) {
        throw new Error('Enter a valid maximum discount.');
      }

      if (
        form.discountType === 'flat' &&
        maxDiscount !== null
      ) {
        throw new Error(
          'Maximum discount is only applicable to percentage coupons.'
        );
      }

      if (Number.isNaN(startsAt.getTime())) {
        throw new Error('Please select a valid start date.');
      }

      if (Number.isNaN(expiresAt.getTime())) {
        throw new Error('Please select a valid expiry date.');
      }

      if (expiresAt <= startsAt) {
        throw new Error('Expiry date must be after the start date.');
      }

      if (
        usageLimit !== null &&
        (!Number.isInteger(usageLimit) || usageLimit < 1)
      ) {
        throw new Error('Usage limit must be at least 1.');
      }

      if (
        editingCoupon &&
        usageLimit !== null &&
        usageLimit < editingCoupon.usedCount
      ) {
        throw new Error(
          `Usage limit cannot be lower than ${editingCoupon.usedCount} existing uses.`
        );
      }

      const payload = {
        code,
        description: form.description.trim(),
        discountType: form.discountType,
        discountValue,
        minOrderAmount,
        maxDiscount:
          form.discountType === 'percentage'
            ? maxDiscount
            : null,
        startsAt: startsAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
        usageLimit,
        isActive: form.isActive,
      };

      setSaving(true);

      const response = await api<CouponResponse>(
        editingCoupon
          ? `/coupons/admin/${encodeURIComponent(editingCoupon._id)}`
          : '/coupons/admin',
        {
          method: editingCoupon ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        }
      );

      if (response.success === false) {
        throw new Error(response.message || 'Unable to save coupon.');
      }

      setSuccess(
        response.message ||
          (editingCoupon
            ? 'Coupon updated successfully.'
            : 'Coupon created successfully.')
      );

      setModalOpen(false);
      setEditingCoupon(null);
      setForm(EMPTY_FORM);

      await loadCoupons();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save coupon.'
      );
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // TOGGLE COUPON STATUS
  // =====================================================

  const toggleCoupon = async (coupon: Coupon) => {
    try {
      setError('');
      setSuccess('');

      const response = await api<CouponResponse>(
        `/coupons/admin/${encodeURIComponent(coupon._id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            isActive: !coupon.isActive,
          }),
        }
      );

      if (response.success === false) {
        throw new Error(
          response.message || 'Unable to update coupon status.'
        );
      }

      setSuccess(
        response.message ||
          `Coupon ${coupon.isActive ? 'disabled' : 'enabled'} successfully.`
      );

      await loadCoupons();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update coupon status.'
      );
    }
  };

  // =====================================================
  // DELETE COUPON
  // =====================================================

  const deleteCoupon = async (coupon: Coupon) => {
    const confirmed = window.confirm(
      `Delete coupon "${coupon.code}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setError('');
      setSuccess('');

      const response = await api<CouponResponse>(
        `/coupons/admin/${encodeURIComponent(coupon._id)}`,
        {
          method: 'DELETE',
        }
      );

      if (response.success === false) {
        throw new Error(
          response.message || 'Unable to delete coupon.'
        );
      }

      setSuccess(response.message || 'Coupon deleted successfully.');

      await loadCoupons();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete coupon.'
      );
    }
  };

  // =====================================================
  // COPY COUPON
  // =====================================================

  const copyCoupon = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);

      setCopiedCode(code);

      window.setTimeout(() => {
        setCopiedCode((current) => (current === code ? '' : current));
      }, 1800);
    } catch {
      setError('Unable to copy coupon code.');
    }
  };

  // =====================================================
  // FILTER COUPONS
  // =====================================================

  const filteredCoupons = useMemo(() => {
    const query = search.trim().toLowerCase();

    return coupons.filter((coupon) => {
      const matchesSearch =
        !query ||
        coupon.code.toLowerCase().includes(query) ||
        coupon.description?.toLowerCase().includes(query);

      const state = getCouponState(coupon);

      const matchesFilter =
        filter === 'all' ||
        (filter === 'active' && state.className === 'active') ||
        (filter === 'disabled' && state.className === 'disabled') ||
        (filter === 'expired' && state.className === 'expired') ||
        (filter === 'scheduled' && state.className === 'scheduled');

      return matchesSearch && matchesFilter;
    });
  }, [coupons, search, filter]);

  // =====================================================
  // SUMMARY
  // =====================================================

  const activeCoupons = coupons.filter(
    (coupon) => getCouponState(coupon).className === 'active'
  ).length;

  const totalUsage = coupons.reduce(
    (sum, coupon) => sum + Number(coupon.usedCount || 0),
    0
  );

  const disabledCoupons = coupons.filter(
    (coupon) => !coupon.isActive
  ).length;

  const expiredCoupons = coupons.filter(
    (coupon) => getCouponState(coupon).className === 'expired'
  ).length;

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="coupons-page">
      <SectionTitle
        eyebrow="PROMOTIONS & DISCOUNTS"
        title="Coupons & Offers"
        description="Create promotional codes, manage discounts and track coupon usage."
      />

      {/* SUMMARY */}
      <div className="coupons-stats-grid">
        <div className="coupon-stat-card">
          <div className="coupon-stat-icon purple">
            <TicketPercent size={20} />
          </div>

          <div>
            <span>Total coupons</span>
            <strong>{coupons.length}</strong>
            <small>All created offers</small>
          </div>
        </div>

        <div className="coupon-stat-card">
          <div className="coupon-stat-icon green">
            <CheckCircle2 size={20} />
          </div>

          <div>
            <span>Active coupons</span>
            <strong>{activeCoupons}</strong>
            <small>Currently available</small>
          </div>
        </div>

        <div className="coupon-stat-card">
          <div className="coupon-stat-icon orange">
            <TrendingUp size={20} />
          </div>

          <div>
            <span>Total redemptions</span>
            <strong>{totalUsage}</strong>
            <small>Recorded coupon uses</small>
          </div>
        </div>

        <div className="coupon-stat-card">
          <div className="coupon-stat-icon red">
            <Clock3 size={20} />
          </div>

          <div>
            <span>Expired / disabled</span>
            <strong>{expiredCoupons + disabledCoupons}</strong>
            <small>
              {expiredCoupons} expired · {disabledCoupons} disabled
            </small>
          </div>
        </div>
      </div>

      {/* FESTIVAL CODE GENERATOR */}
      <div className="festival-generator">
        <div className="festival-generator-content">
          <div className="festival-generator-icon">
            <Sparkles size={22} />
          </div>

          <div>
            <span className="festival-eyebrow">
              QUICK COUPON GENERATOR
            </span>

            <h2>Create a festival offer code</h2>

            <p>
              Generate a unique promotional code for festivals,
              celebrations and special offers.
            </p>
          </div>
        </div>

        <div className="festival-generator-actions">
          <div className="festival-prefix-field">
            <label htmlFor="festival-prefix">Code prefix</label>

            <input
              id="festival-prefix"
              value={festivalPrefix}
              onChange={(event) =>
                setFestivalPrefix(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 12)
                )
              }
              placeholder="FEST"
              maxLength={12}
            />
          </div>

          <button
            type="button"
            className="festival-generate-btn"
            disabled={generating || !festivalPrefix.trim()}
            onClick={() => generateCouponCode()}
          >
            <Sparkles size={16} />
            {generating ? 'Generating...' : 'Generate code'}
          </button>
        </div>

        {generatedCode && (
          <div className="generated-code-result">
            <div>
              <span>Generated code</span>
              <strong>{generatedCode}</strong>
            </div>

            <button
              type="button"
              onClick={() => copyCoupon(generatedCode)}
              aria-label="Copy generated coupon"
            >
              {copiedCode === generatedCode ? (
                <Check size={16} />
              ) : (
                <Copy size={16} />
              )}
              {copiedCode === generatedCode ? 'Copied' : 'Copy'}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingCoupon(null);
                setForm({
                  ...EMPTY_FORM,
                  code: generatedCode,
                  description: 'Festival special offer',
                  startsAt: getLocalDateTime(),
                  expiresAt: getLocalDateTime(7),
                });
                setModalOpen(true);
              }}
            >
              <Plus size={15} />
              Create offer
            </button>
          </div>
        )}
      </div>

      {/* COUPON MANAGEMENT */}
      <div className="coupons-panel">
        <div className="coupons-panel-header">
          <div>
            <h2>All coupons</h2>
            <p>Manage your restaurant promotional offers.</p>
          </div>

          <div className="coupons-header-actions">
            <button
              type="button"
              className="coupon-refresh-btn"
              onClick={() => loadCoupons(true)}
              disabled={loading}
            >
              <RefreshCw
                size={15}
                className={loading ? 'coupon-spin' : ''}
              />
              Refresh
            </button>

            <button
              type="button"
              className="coupon-create-btn"
              onClick={openCreateModal}
            >
              <Plus size={17} />
              Create coupon
            </button>
          </div>
        </div>

        {/* ALERTS */}
        {error && !modalOpen && (
          <div className="coupon-alert error">
            <AlertCircle size={17} />
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {success && (
          <div className="coupon-alert success">
            <CheckCircle2 size={17} />
            <span>{success}</span>

            <button
              type="button"
              onClick={() => setSuccess('')}
              aria-label="Dismiss success"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* TOOLBAR */}
        <div className="coupons-toolbar">
          <div className="coupons-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search coupon code or description..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="coupons-filter">
            <label htmlFor="coupon-filter">Status</label>

            <select
              id="coupon-filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All coupons</option>
              <option value="active">Active</option>
              <option value="scheduled">Scheduled</option>
              <option value="expired">Expired</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
        </div>

        {/* COUPON TABLE */}
        {loading ? (
          <div className="coupons-empty">
            <RefreshCw size={25} className="coupon-spin" />
            <p>Loading coupons...</p>
          </div>
        ) : filteredCoupons.length === 0 ? (
          <div className="coupons-empty">
            <div className="coupons-empty-icon">
              <Gift size={27} />
            </div>

            <h3>
              {search || filter !== 'all'
                ? 'No matching coupons'
                : 'No coupons created yet'}
            </h3>

            <p>
              {search || filter !== 'all'
                ? 'Try changing your search or filter.'
                : 'Create your first coupon to start offering discounts.'}
            </p>

            {!search && filter === 'all' && (
              <button
                type="button"
                onClick={openCreateModal}
              >
                <Plus size={16} />
                Create your first coupon
              </button>
            )}
          </div>
        ) : (
          <div className="coupons-table-wrap">
            <table className="coupons-table">
              <thead>
                <tr>
                  <th>Coupon</th>
                  <th>Discount</th>
                  <th>Minimum order</th>
                  <th>Validity</th>
                  <th>Usage</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCoupons.map((coupon) => {
                  const state = getCouponState(coupon);

                  return (
                    <tr key={coupon._id}>
                      {/* CODE */}
                      <td>
                        <div className="coupon-code-cell">
                          <div className="coupon-code-icon">
                            <Tag size={16} />
                          </div>

                          <div>
                            <strong>{coupon.code}</strong>

                            <small>
                              {coupon.description || 'Special offer'}
                            </small>

                            <button
                              type="button"
                              className="coupon-copy-btn"
                              onClick={() => copyCoupon(coupon.code)}
                            >
                              {copiedCode === coupon.code ? (
                                <Check size={12} />
                              ) : (
                                <Copy size={12} />
                              )}

                              {copiedCode === coupon.code
                                ? 'Copied'
                                : 'Copy code'}
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* DISCOUNT */}
                      <td>
                        <div className="coupon-discount-cell">
                          <strong>{getDiscountLabel(coupon)}</strong>

                          {coupon.discountType === 'percentage' &&
                            coupon.maxDiscount != null && (
                              <small>
                                Up to ₹
                                {formatCurrency(coupon.maxDiscount)}
                              </small>
                            )}
                        </div>
                      </td>

                      {/* MINIMUM ORDER */}
                      <td>
                        <span className="coupon-minimum">
                          ₹{formatCurrency(coupon.minOrderAmount)}
                        </span>
                      </td>

                      {/* VALIDITY */}
                      <td>
                        <div className="coupon-validity">
                          <span>
                            <CalendarDays size={13} />
                            {formatDate(coupon.expiresAt)}
                          </span>

                          <small>
                            Starts: {formatDate(coupon.startsAt)}
                          </small>
                        </div>
                      </td>

                      {/* USAGE */}
                      <td>
                        <div className="coupon-usage">
                          <strong>{getUsageLabel(coupon)}</strong>

                          {coupon.usageLimit ? (
                            <div className="coupon-usage-bar">
                              <span
                                style={{
                                  width: `${Math.min(
                                    100,
                                    (coupon.usedCount /
                                      coupon.usageLimit) *
                                      100
                                  )}%`,
                                }}
                              />
                            </div>
                          ) : (
                            <small>No usage limit</small>
                          )}
                        </div>
                      </td>

                      {/* STATUS */}
                      <td>
                        <span
                          className={`coupon-status ${state.className}`}
                        >
                          <span />
                          {state.label}
                        </span>
                      </td>

                      {/* ACTIONS */}
                      <td>
                        <div className="coupon-row-actions">
                          <button
                            type="button"
                            className="coupon-action-btn edit"
                            onClick={() => openEditModal(coupon)}
                            title="Edit coupon"
                            aria-label={`Edit ${coupon.code}`}
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            className={`coupon-action-btn power ${
                              coupon.isActive ? 'enabled' : ''
                            }`}
                            onClick={() => toggleCoupon(coupon)}
                            title={
                              coupon.isActive
                                ? 'Disable coupon'
                                : 'Enable coupon'
                            }
                            aria-label={`Toggle ${coupon.code}`}
                          >
                            <Power size={15} />
                          </button>

                          <button
                            type="button"
                            className="coupon-action-btn delete"
                            onClick={() => deleteCoupon(coupon)}
                            title="Delete coupon"
                            aria-label={`Delete ${coupon.code}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="coupons-panel-footer">
          <span>
            Showing {filteredCoupons.length} of {coupons.length} coupons
          </span>

          <span>
            <span className="coupon-footer-dot" />
            Coupon data synchronized
          </span>
        </div>
      </div>

      {/* =====================================================
          CREATE / EDIT MODAL
      ===================================================== */}

      {modalOpen && (
        <div
          className="coupon-modal-overlay"
          onClick={closeModal}
        >
          <div
            className="coupon-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="coupon-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="coupon-modal-header">
              <div className="coupon-modal-heading">
                <div className="coupon-modal-icon">
                  <TicketPercent size={21} />
                </div>

                <div>
                  <h2 id="coupon-modal-title">
                    {editingCoupon ? 'Edit coupon' : 'Create coupon'}
                  </h2>

                  <p>
                    Configure your promotional discount and validity.
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="coupon-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveCoupon}>
              <div className="coupon-modal-body">
                {error && (
                  <div className="coupon-alert error">
                    <AlertCircle size={16} />
                    <span>{error}</span>
                  </div>
                )}

                {/* COUPON CODE */}
                <div className="coupon-form-section">
                  <div className="coupon-form-section-title">
                    <Hash size={16} />
                    <h3>Coupon information</h3>
                  </div>

                  <div className="coupon-form-group">
                    <label htmlFor="coupon-code">
                      Coupon code <span>*</span>
                    </label>

                    <div className="coupon-code-input-row">
                      <input
                        id="coupon-code"
                        value={form.code}
                        onChange={(event) =>
                          updateField(
                            'code',
                            event.target.value
                              .toUpperCase()
                              .replace(/\s+/g, '')
                          )
                        }
                        placeholder="e.g. DIWALI20"
                        maxLength={30}
                        required
                      />

                      <button
                        type="button"
                        className="coupon-generate-inline"
                        disabled={generating}
                        onClick={() =>
                          generateCouponCode(festivalPrefix)
                        }
                      >
                        <Sparkles size={15} />
                        Generate
                      </button>
                    </div>

                    <small>
                      Use letters, numbers and hyphens. Minimum 3 characters.
                    </small>
                  </div>

                  <div className="coupon-form-group">
                    <label htmlFor="coupon-description">
                      Offer description
                    </label>

                    <input
                      id="coupon-description"
                      value={form.description}
                      onChange={(event) =>
                        updateField('description', event.target.value)
                      }
                      placeholder="e.g. Special Diwali discount"
                      maxLength={200}
                    />
                  </div>
                </div>

                {/* DISCOUNT */}
                <div className="coupon-form-section">
                  <div className="coupon-form-section-title">
                    <IndianRupee size={16} />
                    <h3>Discount configuration</h3>
                  </div>

                  <div className="coupon-form-group">
                    <label>Discount type</label>

                    <div className="coupon-discount-type">
                      <button
                        type="button"
                        className={
                          form.discountType === 'percentage'
                            ? 'selected'
                            : ''
                        }
                        onClick={() => {
                          updateField('discountType', 'percentage');
                          updateField(
                            'maxDiscount',
                            form.maxDiscount || '50'
                          );
                        }}
                      >
                        <Percent size={17} />
                        <span>
                          <strong>Percentage</strong>
                          <small>Example: 20% off</small>
                        </span>
                      </button>

                      <button
                        type="button"
                        className={
                          form.discountType === 'flat'
                            ? 'selected'
                            : ''
                        }
                        onClick={() => {
                          updateField('discountType', 'flat');
                          updateField('maxDiscount', '');
                        }}
                      >
                        <IndianRupee size={17} />
                        <span>
                          <strong>Flat amount</strong>
                          <small>Example: ₹50 off</small>
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="coupon-form-grid">
                    <div className="coupon-form-group">
                      <label htmlFor="coupon-discount-value">
                        Discount value <span>*</span>
                      </label>

                      <div className="coupon-input-with-icon">
                        {form.discountType === 'percentage' ? (
                          <Percent size={16} />
                        ) : (
                          <IndianRupee size={16} />
                        )}

                        <input
                          id="coupon-discount-value"
                          type="number"
                          min="0.01"
                          max={
                            form.discountType === 'percentage'
                              ? 100
                              : undefined
                          }
                          step="0.01"
                          value={form.discountValue}
                          onChange={(event) =>
                            updateField(
                              'discountValue',
                              event.target.value
                            )
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="coupon-form-group">
                      <label htmlFor="coupon-minimum">
                        Minimum order amount
                      </label>

                      <div className="coupon-input-with-icon">
                        <IndianRupee size={16} />

                        <input
                          id="coupon-minimum"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.minOrderAmount}
                          onChange={(event) =>
                            updateField(
                              'minOrderAmount',
                              event.target.value
                            )
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {form.discountType === 'percentage' && (
                    <div className="coupon-form-group">
                      <label htmlFor="coupon-max-discount">
                        Maximum discount amount
                      </label>

                      <div className="coupon-input-with-icon">
                        <IndianRupee size={16} />

                        <input
                          id="coupon-max-discount"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.maxDiscount}
                          onChange={(event) =>
                            updateField(
                              'maxDiscount',
                              event.target.value
                            )
                          }
                          placeholder="e.g. 50"
                        />
                      </div>

                      <small>
                        Leave empty for no maximum discount.
                      </small>
                    </div>
                  )}

                  <div className="coupon-discount-preview">
                    <Gift size={17} />

                    <span>
                      Customer gets{' '}
                      <strong>
                        {form.discountType === 'percentage'
                          ? `${form.discountValue || 0}% discount`
                          : `₹${form.discountValue || 0} discount`}
                      </strong>

                      {Number(form.minOrderAmount) > 0
                        ? ` on orders above ₹${formatCurrency(
                            Number(form.minOrderAmount)
                          )}`
                        : ' on eligible orders'}
                      .
                    </span>
                  </div>
                </div>

                {/* VALIDITY */}
                <div className="coupon-form-section">
                  <div className="coupon-form-section-title">
                    <CalendarDays size={16} />
                    <h3>Validity & usage</h3>
                  </div>

                  <div className="coupon-form-grid">
                    <div className="coupon-form-group">
                      <label htmlFor="coupon-start">
                        Start date <span>*</span>
                      </label>

                      <input
                        id="coupon-start"
                        type="datetime-local"
                        value={form.startsAt}
                        onChange={(event) =>
                          updateField('startsAt', event.target.value)
                        }
                        required
                      />
                    </div>

                    <div className="coupon-form-group">
                      <label htmlFor="coupon-expiry">
                        Expiry date <span>*</span>
                      </label>

                      <input
                        id="coupon-expiry"
                        type="datetime-local"
                        value={form.expiresAt}
                        min={form.startsAt || undefined}
                        onChange={(event) =>
                          updateField('expiresAt', event.target.value)
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="coupon-form-group">
                    <label htmlFor="coupon-usage-limit">
                      Maximum usage limit
                    </label>

                    <input
                      id="coupon-usage-limit"
                      type="number"
                      min={editingCoupon ? editingCoupon.usedCount : 1}
                      step="1"
                      value={form.usageLimit}
                      onChange={(event) =>
                        updateField('usageLimit', event.target.value)
                      }
                      placeholder="Leave empty for unlimited usage"
                    />

                    <small>
                      {editingCoupon
                        ? `${editingCoupon.usedCount} existing uses. Limit cannot be lower than this.`
                        : 'Leave empty to allow unlimited redemptions.'}
                    </small>
                  </div>
                </div>

                {/* STATUS */}
                <div className="coupon-form-status">
                  <div className="coupon-status-info">
                    <div className="coupon-status-icon">
                      <Power size={17} />
                    </div>

                    <div>
                      <strong>Coupon availability</strong>
                      <small>
                        {form.isActive
                          ? 'Coupon is enabled and can be used during its validity period.'
                          : 'Coupon is disabled and cannot be redeemed.'}
                      </small>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`coupon-toggle ${
                      form.isActive ? 'on' : ''
                    }`}
                    onClick={() =>
                      updateField('isActive', !form.isActive)
                    }
                    aria-label="Toggle coupon availability"
                    aria-pressed={form.isActive}
                  >
                    <span />
                  </button>
                </div>
              </div>

              {/* FOOTER */}
              <div className="coupon-modal-footer">
                <button
                  type="button"
                  className="coupon-cancel-btn"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="coupon-save-btn"
                  disabled={saving || generating}
                >
                  {saving ? (
                    <>
                      <RefreshCw size={16} className="coupon-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      {editingCoupon
                        ? 'Save changes'
                        : 'Create coupon'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
