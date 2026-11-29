import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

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
} from 'lucide-react';

import { useCart } from '../../hooks/useCart';
import {
  getSession,
  customerRequest,
} from '../../utils/session';

import { getDiscountedPrice } from '../../services/menu';

import SectionTitle from '../../components/SectionTitle';

import './PaymentPage.scss';

const RESTAURANT_UPI = 'restaurant@upi';
const RESTAURANT_NAME = 'SHRI HARI';

export default function PaymentPage() {
  const [utr, setUtr] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const c = useCart();
  const nav = useNavigate();
  const s = getSession();

  const total = Math.round(c.total);

  const tableLabel =
    s?.table || localStorage.getItem('qrTable') || '2';

  const upi = `upi://pay?pa=${encodeURIComponent(
    RESTAURANT_UPI
  )}&pn=${encodeURIComponent(
    RESTAURANT_NAME
  )}&am=${total.toFixed(2)}&cu=INR`;

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(RESTAURANT_UPI);
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setError('Unable to copy UPI ID. Please copy it manually.');
    }
  };

  const submitPayment = async () => {
    if (!s) {
      nav('/');
      return;
    }

    if (c.cart.length === 0) {
      nav('/menu');
      return;
    }

    if (utr.trim().length < 6 || loading) return;

    try {
      setLoading(true);
      setError('');

      const items = c.cart.map((line) => {
        const item = line.item;

        const unitPrice = Math.round(
          getDiscountedPrice(item, line.size)
        );

        return {
          menuItem: item._id,
          name: item.name,
          size: line.size,
          quantity: line.qty,
          unitPrice,
          discount: Number(item.discount || 0),
          image: item.image || '',
          prepMinutes: item.prepMinutes || 10,
        };
      });

      const response = await customerRequest('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items,
          subtotal: total,
          total,
          utr: utr.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.order) {
        throw new Error(data.message || 'Unable to place order.');
      }

      c.clear();

      nav(`/tracking/${data.order.orderNumber}`);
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

  // SESSION EXPIRED
  if (!s) {
    return (
      <div className="page-wrap payment-page">
        <div className="payment-session-error">
          <div className="payment-session-icon">
            <AlertCircle size={28} />
          </div>

          <h2>Session expired</h2>

          <p>
            Your dining session has expired. Please scan your table QR
            code again to continue.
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

  // EMPTY CART
  if (c.cart.length === 0) {
    return (
      <div className="page-wrap payment-page">
        <div className="payment-session-error">
          <div className="payment-session-icon">
            <Wallet size={28} />
          </div>

          <h2>No items to pay for</h2>

          <p>
            Your cart is empty. Add dishes from the menu to continue.
          </p>

          <Link to="/menu" className="payment-primary-btn">
            Browse menu
            <ArrowRight size={17} strokeWidth={2.5} />
          </Link>
        </div>
      </div>
    );
  }

  const isUtrReady = utr.trim().length >= 6;

  return (
    <div className="page-wrap payment-page">
      {/* BACK LINK */}
      <Link to="/checkout" className="back-link payment-back-link">
        <ArrowLeft size={16} strokeWidth={2.5} />
        Back to checkout
      </Link>

      {/* HEADER & 3-STEP PROGRESS */}
      <div className="payment-heading">
        <div>
          <span className="payment-eyebrow">FINAL STEP</span>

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
            <span className="payment-step-number">3</span>
            <span>Payment</span>
          </div>
        </div>
      </div>

      <div className="payment-layout">
        {/* LEFT: PAYMENT METHODS */}
        <div className="payment-main">
          {/* BLINKIT GOLDEN-AMBER AMOUNT CARD */}
          <section
            className="payment-amount-card"
            style={{ animationDelay: '30ms' }}
          >
            <div className="amount-ambient-orb" aria-hidden="true" />

            <div className="payment-amount-top">
              <div className="payment-amount-icon">
                <Wallet size={18} />
              </div>

              <span>AMOUNT TO PAY · TABLE {tableLabel}</span>

              <span className="payment-secure-badge">
                <LockKeyhole size={12} />
                Secure
              </span>
            </div>

            <div className="payment-amount">
              ₹{total.toLocaleString('en-IN')}
            </div>

            <div className="payment-amount-bottom">
              <span>
                <ShieldCheck size={14} />
                Inclusive of all table discounts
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
                <p>Use GPay, PhonePe, Paytm, or any UPI app.</p>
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
                  Dynamic QR code integration ready — or tap below to
                  open your UPI app directly.
                </span>
              </div>
            </div>

            {/* UPI DETAILS */}
            <div className="payment-upi-details">
              <div className="payment-upi-label">
                <span>Restaurant UPI ID</span>
                <span className="payment-upi-verified">
                  <CheckCircle2 size={12} />
                  Verified address
                </span>
              </div>

              <div className="payment-upi-value">
                <strong>{RESTAURANT_UPI}</strong>

                <button
                  type="button"
                  className={copied ? 'is-copied' : ''}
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
            <a href={upi} className="payment-upi-button">
              <Smartphone size={17} />
              <span>Open UPI application</span>
              <ArrowRight size={16} strokeWidth={2.5} />
            </a>

            <p className="payment-upi-note">
              Your UPI app will open with the restaurant payment address
              and ₹{total.toLocaleString('en-IN')} pre-filled.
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
                <p>Enter your 12-digit UPI transaction / UTR ID.</p>
              </div>
            </div>

            <label className="payment-form-label">
              <span>UPI transaction reference / UTR</span>

              <div
                className={`utr-input-shell ${isUtrReady ? 'is-ready' : ''}`}
              >
                <input
                  type="text"
                  value={utr}
                  onChange={(event) => {
                    setUtr(event.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g. 432910482910"
                  autoComplete="off"
                  spellCheck={false}
                />
                {isUtrReady && <CheckCircle2 size={17} />}
              </div>

              <small>
                Enter the reference shown on your successful UPI receipt.
              </small>
            </label>

            {error && (
              <div className="payment-error" role="alert">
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
                  Submitting order to kitchen...
                </>
              ) : (
                <>
                  <span>Submit payment reference</span>
                  <ArrowRight size={18} strokeWidth={2.6} />
                </>
              )}
            </button>

            <p className="payment-submit-note">
              Submit only after completing payment in your UPI app.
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
                      <strong>{line.item.name}</strong>

                      <span>
                        {line.size === 'half' ? 'Half' : 'Full'} · Qty{' '}
                        {line.qty}
                      </span>
                    </div>

                    <b>
                      ₹
                      {Math.round(
                        unitPrice * line.qty
                      ).toLocaleString('en-IN')}
                    </b>
                  </div>
                );
              })}
            </div>

            <div className="payment-summary-divider" />

            <div className="payment-summary-row">
              <span>Items subtotal</span>
              <strong>₹{total.toLocaleString('en-IN')}</strong>
            </div>

            <div className="payment-summary-total">
              <span>Total payable</span>
              <strong>₹{total.toLocaleString('en-IN')}</strong>
            </div>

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

            <Link to="/checkout" className="payment-edit-order">
              <ArrowLeft size={14} />
              Edit order
            </Link>
          </div>

          <div
            className="payment-assurance-card"
            style={{ animationDelay: '220ms' }}
          >
            <ShieldCheck size={19} />

            <div>
              <strong>Payment safety</strong>

              <p>
                Always verify the restaurant UPI address and amount
                before confirming payment.
              </p>
            </div>
          </div>

          <div
            className="payment-processing-note"
            style={{ animationDelay: '250ms' }}
          >
            <Clock size={16} />

            <span>
              Kitchen preparation begins immediately once your payment
              is confirmed.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}