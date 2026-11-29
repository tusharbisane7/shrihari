import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Zap,
  Sparkles,
  UtensilsCrossed,
  Plus,
} from 'lucide-react';

import { useCart } from '../../hooks/useCart';
import { getSession } from '../../utils/session';

import {
  getBasePrice,
  getDiscountedPrice,
  getDiscountValue,
} from '../../services/menu';

import SectionTitle from '../../components/SectionTitle';

import './Checkout.scss';

export default function CheckoutPage() {
  const c = useCart();
  const s = getSession();
  const nav = useNavigate();

  const tableLabel =
    s?.table || localStorage.getItem('qrTable') || '2';

  const formatPrice = (price: number) =>
    Number.isInteger(price) ? `₹${price}` : `₹${price.toFixed(2)}`;

  const hasValidImage = (img?: string) =>
    Boolean(img && img.trim() && !img.includes('placehold.co'));

  const originalTotal = c.cart.reduce(
    (sum, line) => sum + getBasePrice(line.item, line.size) * line.qty,
    0
  );

  const savings = Math.max(0, originalTotal - c.total);

  return (
    <div className="page-wrap checkout-page">
      {/* BACK NAVIGATION */}
      <Link className="back-link checkout-back-link" to="/cart">
        <ArrowLeft size={16} strokeWidth={2.5} />
        Back to cart
      </Link>

      {/* PAGE HEADER & 3-STEP PROGRESS */}
      <div className="checkout-heading">
        <div>
          <span className="checkout-eyebrow">ALMOST THERE</span>

          <SectionTitle
            title="Checkout"
            description="Review your order before proceeding to payment."
          />
        </div>

        <div className="checkout-step-indicator">
          <span className="checkout-step completed">
            <CheckCircle2 size={14} />
            Cart
          </span>

          <span className="checkout-step-line active" />

          <span className="checkout-step current">
            <span>2</span>
            Checkout
          </span>

          <span className="checkout-step-line" />

          <span className="checkout-step">
            <span>3</span>
            Payment
          </span>
        </div>
      </div>

      {/* EMPTY CART */}
      {c.cart.length === 0 ? (
        <div className="checkout-empty">
          <div className="checkout-empty-icon">
            <ShoppingBag size={30} />
          </div>

          <h3>Your cart is empty</h3>

          <p>Add some delicious dishes before proceeding to checkout.</p>

          <Link to="/menu" className="checkout-primary-btn">
            Browse menu
            <ArrowRight size={17} strokeWidth={2.5} />
          </Link>
        </div>
      ) : (
        <div className="checkout-layout">
          {/* LEFT CONTENT */}
          <div className="checkout-main">
            {/* DINING INFORMATION */}
            <section
              className="checkout-card"
              style={{ animationDelay: '40ms' }}
            >
              <div className="checkout-card-heading">
                <div className="checkout-heading-icon">
                  <MapPin size={18} />
                </div>

                <div>
                  <h3>Dining information</h3>
                  <p>Your order will be served directly at your table.</p>
                </div>

                <span className="checkout-confirmed">
                  <i aria-hidden="true" />
                  Confirmed
                </span>
              </div>

              <div className="checkout-customer-grid">
                <div className="checkout-customer-detail">
                  <span>Customer name</span>
                  <strong>{s?.name || 'Guest'}</strong>
                </div>

                <div className="checkout-customer-detail">
                  <span>Table number</span>
                  <strong>Table {tableLabel}</strong>
                </div>
              </div>

              <div className="checkout-dining-note">
                <Zap size={15} />
                <span>
                  Express kitchen serve: prepared hot in 10–15 mins after
                  confirmation.
                </span>
              </div>
            </section>

            {/* ORDER ITEMS */}
            <section
              className="checkout-card"
              style={{ animationDelay: '100ms' }}
            >
              <div className="checkout-card-heading">
                <div className="checkout-heading-icon">
                  <ShoppingBag size={18} />
                </div>

                <div>
                  <h3>Order details</h3>
                  <p>
                    {c.count} {c.count === 1 ? 'item' : 'items'} in your order
                  </p>
                </div>

                <Link to="/cart" className="checkout-edit-link">
                  Edit
                </Link>
              </div>

              <div className="checkout-items">
                {c.cart.map((line) => {
                  const { item, size, qty } = line;

                  const basePrice = getBasePrice(item, size);
                  const finalPrice = getDiscountedPrice(item, size);
                  const hasDiscount =
                    getDiscountValue(item) > 0 && finalPrice < basePrice;

                  return (
                    <div
                      className="checkout-item"
                      key={`${item._id}-${size}`}
                    >
                      <div className="checkout-item-image">
                        {hasValidImage(item.image) ? (
                          <img src={item.image} alt={item.name} />
                        ) : (
                          <div className="checkout-fallback-thumb">
                            <UtensilsCrossed size={18} />
                          </div>
                        )}
                      </div>

                      <div className="checkout-item-info">
                        <strong>{item.name}</strong>

                        <span>
                          {size === 'half' ? 'Half' : 'Full'} portion · Qty{' '}
                          {qty}
                        </span>

                        <div className="checkout-item-unit-price">
                          {formatPrice(finalPrice)}
                          {hasDiscount && <del>{formatPrice(basePrice)}</del>}
                        </div>
                      </div>

                      <div className="checkout-item-total">
                        {formatPrice(finalPrice * qty)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <Link to="/menu" className="checkout-add-more">
                <Plus size={15} strokeWidth={2.8} />
                Add more items
              </Link>
            </section>
          </div>

          {/* RIGHT ORDER SUMMARY */}
          <aside className="checkout-sidebar">
            <div
              className="checkout-summary-card"
              style={{ animationDelay: '140ms' }}
            >
              <div className="checkout-summary-title">
                <h3>Payment summary</h3>
                <span>Order breakdown</span>
              </div>

              <div className="checkout-summary-row">
                <span>Subtotal</span>
                <strong>{formatPrice(originalTotal)}</strong>
              </div>

              {savings > 0 && (
                <div className="checkout-summary-row checkout-savings">
                  <span>
                    <Sparkles size={13} />
                    Item discounts
                  </span>
                  <strong>- {formatPrice(savings)}</strong>
                </div>
              )}

              <div className="checkout-summary-row checkout-free-row">
                <span>Table service</span>
                <strong>FREE</strong>
              </div>

              <div className="checkout-summary-divider" />

              <div className="checkout-grand-total">
                <div>
                  <span>Total payable</span>
                  <small>Inclusive of item discounts</small>
                </div>

                <strong>{formatPrice(c.total)}</strong>
              </div>

              <button
                type="button"
                className="checkout-primary-btn checkout-pay-btn"
                onClick={() => nav('/payment')}
              >
                <div className="btn-price-stack">
                  <strong>{formatPrice(c.total)}</strong>
                  <small>TABLE {tableLabel}</small>
                </div>

                <span className="btn-cta-text">
                  Continue to payment
                  <ArrowRight size={17} strokeWidth={2.6} />
                </span>
              </button>

              <div className="checkout-security">
                <ShieldCheck size={15} />
                <span>Secure payment process</span>
              </div>

              <div className="checkout-payment-note">
                <CreditCard size={16} />
                <span>
                  Choose your available payment method on the next screen.
                </span>
              </div>
            </div>

            <div
              className="checkout-help-card"
              style={{ animationDelay: '190ms' }}
            >
              <Clock size={18} />
              <div>
                <strong>Everything look good?</strong>
                <p>
                  Your order details will be available for review before
                  payment confirmation.
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}