
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  LockKeyhole,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wallet,
  AlertCircle,
  Copy,
  Zap,
  TicketPercent,
  ChefHat,
  MessageSquareText,
} from 'lucide-react';

import { useCart } from '../../hooks/useCart';

import {
  getSession,
  customerRequest,
} from '../../utils/session';

import { getDiscountedPrice } from '../../services/menu';

import SectionTitle from '../../components/SectionTitle';

import './PaymentPage.scss';

// =====================================================
// CONFIGURATION
// =====================================================

const RESTAURANT_UPI = 'restaurant@upi';
const RESTAURANT_NAME = 'SHRI HARI';

// =====================================================
// TYPES
// =====================================================

type CookingPreference =
  | 'regular'
  | 'less-spicy'
  | 'extra-spicy'
  | 'less-oil'
  | 'extra-crispy';

interface CheckoutDetails {
  cookingPreferences: CookingPreference[];
  cookingInstructions: string;
  couponCode: string;
  couponDiscount: number;
  subtotal: number;
  total: number;
}

interface OrderResponse {
  success: boolean;
  message?: string;

  order?: {
    _id: string;
    orderNumber: string;
    total: number;
    paymentStatus?: string;
    status?: string;
  };

  priceBreakdown?: {
    subtotal: number;
    itemDiscount: number;
    discountedSubtotal: number;
    couponDiscount: number;
    total: number;
  };
}

// =====================================================
// CHECKOUT DATA
// =====================================================

function getStoredCheckoutDetails(): CheckoutDetails | null {
  try {
    const stored = sessionStorage.getItem(
      'qrCheckoutDetails'
    );

    if (!stored) return null;

    const parsed = JSON.parse(stored);

    return {
      cookingPreferences: Array.isArray(
        parsed.cookingPreferences
      )
        ? parsed.cookingPreferences
        : [],

      cookingInstructions:
        typeof parsed.cookingInstructions === 'string'
          ? parsed.cookingInstructions
          : '',

      couponCode:
        typeof parsed.couponCode === 'string'
          ? parsed.couponCode
          : '',

      couponDiscount: Math.max(
        0,
        Number(parsed.couponDiscount) || 0
      ),

      subtotal: Math.max(
        0,
        Number(parsed.subtotal) || 0
      ),

      total: Math.max(
        0,
        Number(parsed.total) || 0
      ),
    };
  } catch {
    return null;
  }
}

function formatPrice(price: number) {
  const safePrice = Number.isFinite(price)
    ? price
    : 0;

  return Number.isInteger(safePrice)
    ? `₹${safePrice.toLocaleString('en-IN')}`
    : `₹${safePrice.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
}

function getCookingLabel(value: string) {
  const labels: Record<string, string> = {
    regular: 'Regular preparation',
    'less-spicy': 'Less spicy',
    'extra-spicy': 'Extra spicy',
    'less-oil': 'Less oil',
    'extra-crispy': 'Extra crispy',
  };

  return labels[value] || value;
}

// =====================================================
// COMPONENT
// =====================================================

export default function PaymentPage() {
  const [utr, setUtr] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const c = useCart();
  const nav = useNavigate();
  const location = useLocation();
  const s = getSession();

  // ===================================================
  // CHECKOUT DETAILS
  // ===================================================

  const checkoutDetails = useMemo(() => {
    const navigationDetails =
      location.state?.checkoutDetails as
        | CheckoutDetails
        | undefined;

    if (navigationDetails) {
      return navigationDetails;
    }

    return getStoredCheckoutDetails();
  }, [location.state]);

  const couponCode =
    checkoutDetails?.couponCode || '';

  // This is only an estimated amount for display.
  // The backend independently calculates the final amount.
  const subtotal = c.total;

  const estimatedCouponDiscount =
    checkoutDetails?.couponDiscount || 0;

  const estimatedTotal = Math.max(
    0,
    Math.round(
      (subtotal - estimatedCouponDiscount) * 100
    ) / 100
  );

  const tableLabel =
    s?.table ||
    localStorage.getItem('qrTable') ||
    '2';

  const upi = `upi://pay?pa=${encodeURIComponent(
    RESTAURANT_UPI
  )}&pn=${encodeURIComponent(
    RESTAURANT_NAME
  )}&am=${estimatedTotal.toFixed(2)}&cu=INR`;

  const isUtrReady =
    utr.trim().length >= 6 &&
    utr.trim().length <= 50;

  // ===================================================
  // COPY UPI
  // ===================================================

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(
        RESTAURANT_UPI
      );

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setError(
        'Unable to copy UPI ID. Please copy it manually.'
      );
    }
  };

  // ===================================================
  // SUBMIT ORDER
  // ===================================================

  const submitPayment = async () => {
    if (loading) return;

    if (!s) {
      nav('/');
      return;
    }

    if (c.cart.length === 0) {
      nav('/menu');
      return;
    }

    const cleanedUtr = utr.trim();

    if (
      cleanedUtr.length < 6 ||
      cleanedUtr.length > 50
    ) {
      setError(
        'Please enter a valid UPI transaction reference.'
      );
      return;
    }

    try {
      setLoading(true);
      setError('');

      // -----------------------------------------------
      // Send only item identifiers, sizes and quantities.
      // Backend fetches all prices and discounts from DB.
      // -----------------------------------------------

      const items = c.cart.map((line) => ({
        menuItem: line.item._id,
        size: line.size,
        quantity: line.qty,
      }));

      const payload = {
        items,

        utr: cleanedUtr,

        cookingPreferences:
          checkoutDetails?.cookingPreferences || [],

        cookingInstructions:
          checkoutDetails?.cookingInstructions || '',

        couponCode,
      };

      const response = await customerRequest(
        '/orders',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );

      const data =
        await response.json() as OrderResponse;

      if (
        !response.ok ||
        !data.success ||
        !data.order
      ) {
        throw new Error(
          data.message || 'Unable to place order.'
        );
      }

      // -----------------------------------------------
      // Use backend-calculated total.
      // -----------------------------------------------

      const confirmedTotal =
        Number(data.priceBreakdown?.total) ||
        Number(data.order.total) ||
        0;

      // Save authoritative order amount for tracking.
      sessionStorage.setItem(
        'qrLastOrderDetails',
        JSON.stringify({
          orderNumber: data.order.orderNumber,
          total: confirmedTotal,
          paymentStatus:
            data.order.paymentStatus || 'verification',
          status:
            data.order.status || 'Payment verification',
        })
      );

      // -----------------------------------------------
      // Clear checkout details and cart.
      // -----------------------------------------------

      sessionStorage.removeItem(
        'qrCheckoutDetails'
      );

      c.clear();

      // -----------------------------------------------
      // Navigate to tracking.
      // -----------------------------------------------

      nav(
        `/tracking/${data.order.orderNumber}`,
        {
          replace: true,
          state: {
            orderNumber: data.order.orderNumber,
            total: confirmedTotal,
            paymentStatus:
              data.order.paymentStatus || 'verification',
            status:
              data.order.status || 'Payment verification',
          },
        }
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your order.'
      );
    } finally {
      setLoading(false);
    }
  };

  // ===================================================
  // SESSION EXPIRED
  // ===================================================

  if (!s) {
    return (
      <div className="page-wrap payment-page">
        <div className="payment-session-error">
          <div className="payment-session-icon">
            <AlertCircle size={28} />
          </div>

          <h2>Session expired</h2>

          <p>
            Your dining session has expired. Please scan your
            table QR code again to continue.
          </p>

          <button
            type="button"
            className="payment-primary-btn"
            onClick={() => nav('/')}
          >
            Return to home
            <ArrowRight size={17} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    );
  }

  // ===================================================
  // EMPTY CART
  // ===================================================

  if (c.cart.length === 0) {
    return (
      <div className="page-wrap payment-page">
        <div className="payment-session-error">
          <div className="payment-session-icon">
            <Wallet size={28} />
          </div>

          <h2>No items to pay for</h2>

          <p>
            Your cart is empty. Add dishes from the menu
            to continue.
          </p>

          <Link
            to="/menu"
            className="payment-primary-btn"
          >
            Browse menu
            <ArrowRight size={17} strokeWidth={2.5} />
          </Link>
        </div>
      </div>
    );
  }

  // ===================================================
  // MAIN PAGE
  // ===================================================

  return (
    <div className="page-wrap payment-page">

      {/* BACK LINK */}

      <Link
        to="/checkout"
        className="back-link payment-back-link"
      >
        <ArrowLeft size={16} strokeWidth={2.5} />
        Back to checkout
      </Link>

      {/* HEADER & PROGRESS */}

      <div className="payment-heading">
        <div>
          <span className="payment-eyebrow">
            FINAL STEP
          </span>

          <SectionTitle
            title="Complete your payment"
            description="Pay using UPI and submit your transaction reference."
          />
        </div>

        <div className="payment-progress">
          <div className="payment-progress-step completed">
            <CheckCircle2 size={14} />
            <span>Cart</span>
          </div>

          <span className="payment-progress-line active" />

          <div className="payment-progress-step completed">
            <CheckCircle2 size={14} />
            <span>Checkout</span>
          </div>

          <span className="payment-progress-line active" />

          <div className="payment-progress-step current">
            <span className="payment-step-number">
              3
            </span>
            <span>Payment</span>
          </div>
        </div>
      </div>

      <div className="payment-layout">

        {/* LEFT: PAYMENT METHODS */}

        <div className="payment-main">

          {/* AMOUNT CARD */}

          <section
            className="payment-amount-card"
            style={{ animationDelay: '30ms' }}
          >
            <div
              className="amount-ambient-orb"
              aria-hidden="true"
            />

            <div className="payment-amount-top">
              <div className="payment-amount-icon">
                <Wallet size={18} />
              </div>

              <span>
                AMOUNT TO PAY · TABLE {tableLabel}
              </span>

              <span className="payment-secure-badge">
                <LockKeyhole size={12} />
                Secure
              </span>
            </div>

            <div className="payment-amount">
              {formatPrice(estimatedTotal)}
            </div>

            <div className="payment-amount-bottom">
              <span>
                <ShieldCheck size={14} />
                Inclusive of applicable discounts
              </span>

              <span className="inr-pill">INR</span>
            </div>
          </section>

          {/* UPI PAYMENT */}

          <section
            className="payment-method-card"
            style={{ animationDelay: '90ms' }}
          >
            <div className="payment-card-heading">
              <div className="payment-heading-icon">
                <Smartphone size={18} />
              </div>

              <div>
                <h3>Pay using UPI</h3>
                <p>
                  Use GPay, PhonePe, Paytm, or any UPI app.
                </p>
              </div>

              <span className="payment-method-tag">
                <Zap size={11} />
                UPI
              </span>
            </div>

            {/* QR PLACEHOLDER */}

            <div className="payment-qr-area">
              <div className="payment-qr-placeholder">
                <div className="payment-qr-icon">
                  <QrCode size={42} />
                </div>

                <strong>Scan & Pay via UPI</strong>

                <span>
                  Dynamic QR code integration ready — or
                  tap below to open your UPI app directly.
                </span>
              </div>
            </div>

            {/* UPI DETAILS */}

            <div className="payment-upi-details">
              <div className="payment-upi-label">
                <span>Restaurant UPI ID</span>

                <span className="payment-upi-verified">
                  <CheckCircle2 size={12} />
                  Restaurant address
                </span>
              </div>

              <div className="payment-upi-value">
                <strong>{RESTAURANT_UPI}</strong>

                <button
                  type="button"
                  className={
                    copied ? 'is-copied' : ''
                  }
                  onClick={copyUpi}
                  aria-label="Copy UPI ID"
                >
                  {copied ? (
                    <CheckCircle2 size={15} />
                  ) : (
                    <Copy size={15} />
                  )}

                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>

            {/* OPEN UPI */}

            <a
              href={upi}
              className="payment-upi-button"
            >
              <Smartphone size={17} />

              <span>Open UPI application</span>

              <ArrowRight
                size={16}
                strokeWidth={2.5}
              />
            </a>

            <p className="payment-upi-note">
              Your UPI app will open with the restaurant
              payment address and{' '}
              {formatPrice(estimatedTotal)} pre-filled.
            </p>
          </section>

          {/* UTR FORM */}

          <section
            className="payment-method-card payment-reference-card"
            style={{ animationDelay: '140ms' }}
          >
            <div className="payment-card-heading">
              <div className="payment-heading-icon">
                <CreditCard size={18} />
              </div>

              <div>
                <h3>Payment reference</h3>
                <p>
                  Enter your UPI transaction / UTR ID.
                </p>
              </div>
            </div>

            <label className="payment-form-label">
              <span>
                UPI transaction reference / UTR
              </span>

              <div
                className={`utr-input-shell ${
                  isUtrReady ? 'is-ready' : ''
                }`}
              >
                <input
                  type="text"
                  value={utr}
                  onChange={(event) => {
                    setUtr(event.target.value);

                    if (error) {
                      setError('');
                    }
                  }}
                  placeholder="e.g. 432910482910"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={50}
                />

                {isUtrReady && (
                  <CheckCircle2 size={17} />
                )}
              </div>

              <small>
                Enter the reference shown on your successful
                UPI receipt.
              </small>
            </label>

            {error && (
              <div
                className="payment-error"
                role="alert"
              >
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              className="payment-primary-btn payment-submit-btn"
              disabled={!isUtrReady || loading}
              onClick={submitPayment}
            >
              {loading ? (
                <>
                  <span className="payment-spinner" />
                  Submitting order...
                </>
              ) : (
                <>
                  <span>Submit payment reference</span>

                  <ArrowRight
                    size={18}
                    strokeWidth={2.6}
                  />
                </>
              )}
            </button>

            <p className="payment-submit-note">
              Your order will remain under payment verification
              until the restaurant confirms your transaction.
            </p>
          </section>
        </div>

        {/* RIGHT: ORDER SUMMARY */}

        <aside className="payment-sidebar">

          <div
            className="payment-summary-card"
            style={{ animationDelay: '180ms' }}
          >
            <div className="payment-summary-heading">
              <div>
                <h3>Order summary</h3>
                <p>Your selected dishes</p>
              </div>

              <span>{c.count} items</span>
            </div>

            <div className="payment-summary-items">
              {c.cart.map((line) => {
                const unitPrice = getDiscountedPrice(
                  line.item,
                  line.size
                );

                return (
                  <div
                    className="payment-summary-item"
                    key={`${line.item._id}-${line.size}`}
                  >
                    <div className="payment-summary-item-info">
                      <strong>
                        {line.item.name}
                      </strong>

                      <span>
                        {line.size === 'half'
                          ? 'Half'
                          : 'Full'}{' '}
                        · Qty {line.qty}
                      </span>
                    </div>

                    <b>
                      {formatPrice(
                        unitPrice * line.qty
                      )}
                    </b>
                  </div>
                );
              })}
            </div>

            <div className="payment-summary-divider" />

            <div className="payment-summary-row">
              <span>
                Items total after item discounts
              </span>

              <strong>
                {formatPrice(subtotal)}
              </strong>
            </div>

            {estimatedCouponDiscount > 0 && (
              <div className="payment-summary-row payment-coupon-row">
                <span>
                  <TicketPercent size={14} />
                  Coupon ({couponCode})
                </span>

                <strong>
                  - {formatPrice(
                    estimatedCouponDiscount
                  )}
                </strong>
              </div>
            )}

            <div className="payment-summary-total">
              <span>Estimated payable</span>

              <strong>
                {formatPrice(estimatedTotal)}
              </strong>
            </div>

            <p className="payment-submit-note">
              Final amount is calculated and verified by the
              restaurant server when you submit your order.
            </p>

            {/* COOKING PREFERENCES */}

            {(checkoutDetails?.cookingPreferences?.length ||
              checkoutDetails?.cookingInstructions) && (
              <div className="payment-cooking-summary">
                <div className="payment-cooking-heading">
                  <ChefHat size={16} />
                  <strong>Kitchen instructions</strong>
                </div>

                {checkoutDetails.cookingPreferences.length > 0 && (
                  <div className="payment-cooking-tags">
                    {checkoutDetails.cookingPreferences.map(
                      (preference) => (
                        <span key={preference}>
                          {getCookingLabel(preference)}
                        </span>
                      )
                    )}
                  </div>
                )}

                {checkoutDetails.cookingInstructions && (
                  <div className="payment-cooking-message">
                    <MessageSquareText size={14} />

                    <span>
                      {checkoutDetails.cookingInstructions}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="payment-table-info">
              <div>
                <span>Customer</span>
                <strong>{s.name || 'Guest'}</strong>
              </div>

              <div>
                <span>Table</span>
                <strong>Table {tableLabel}</strong>
              </div>
            </div>

            <Link
              to="/checkout"
              className="payment-edit-order"
            >
              <ArrowLeft size={14} />
              Edit order
            </Link>
          </div>

          {/* PAYMENT SAFETY */}

          <div
            className="payment-assurance-card"
            style={{ animationDelay: '220ms' }}
          >
            <ShieldCheck size={19} />

            <div>
              <strong>Payment safety</strong>

              <p>
                Always verify the restaurant UPI address
                and amount before confirming payment.
              </p>
            </div>
          </div>

          <div
            className="payment-processing-note"
            style={{ animationDelay: '250ms' }}
          >
            <Clock size={16} />

            <span>
              Kitchen preparation begins once your order
              is confirmed.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
