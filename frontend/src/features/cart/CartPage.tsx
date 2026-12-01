
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Minus,
  Plus,
  Trash2,
  ArrowLeft,
  ShoppingBag,
  ShieldCheck,
  ArrowRight,
  Zap,
  Sparkles,
  UtensilsCrossed,
  Clock3,
} from 'lucide-react';

import { useCart } from '../../hooks/useCart';
import { getSession } from '../../utils/session';
import SectionTitle from '../../components/SectionTitle';

import {
  getBasePrice,
  getDiscountedPrice,
  getDiscountValue,
} from '../../services/menu';

import './Cart.scss';

// =====================================================
// HELPERS
// =====================================================

function getPreparationMinutes(prepMinutes?: number): number {
  const value = Number(prepMinutes);

  if (!Number.isFinite(value) || value <= 0) {
    return 10;
  }

  return Math.ceil(value);
}

function formatPreparationTime(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }

  return `${hours}h ${remainingMinutes}m`;
}

// =====================================================
// COMPONENT
// =====================================================

export default function CartPage() {
  const { cart, update, total, count } = useCart();

  const nav = useNavigate();
  const session = getSession();

  const tableLabel =
    session?.table || localStorage.getItem('qrTable') || '2';

  const formatPrice = (price: number) =>
    Number.isInteger(price)
      ? `₹${price}`
      : `₹${price.toFixed(2)}`;

  const hasValidImage = (img?: string) =>
    Boolean(
      img &&
      img.trim() &&
      !img.includes('placehold.co')
    );

  // ===================================================
  // TOTAL SAVINGS
  // ===================================================

  const totalSavings = useMemo(() => {
    return cart.reduce((acc, line) => {
      const base = getBasePrice(line.item, line.size);
      const discounted = getDiscountedPrice(
        line.item,
        line.size
      );

      return (
        acc +
        Math.max(0, base - discounted) * line.qty
      );
    }, 0);
  }, [cart]);

  // ===================================================
  // PREPARATION TIME
  // ===================================================

  const estimatedPrepMinutes = useMemo(() => {
    if (!cart.length) return 0;

    return Math.max(
      ...cart.map((line) =>
        getPreparationMinutes(line.item.prepMinutes)
      )
    );
  }, [cart]);

  const preparationLabel = formatPreparationTime(
    estimatedPrepMinutes
  );

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="page-wrap cart-page">

      {/* BACK LINK & HEADER */}
      <Link className="back-link cart-back-link" to="/menu">
        <ArrowLeft size={16} strokeWidth={2.5} />
        Continue shopping
      </Link>

      <div className="cart-heading">
        <div>
          <span className="cart-eyebrow">
            TABLE {tableLabel} SELECTION
          </span>

          <SectionTitle
            title="Your cart"
            description="Review your selection before checkout."
          />
        </div>

        {cart.length > 0 && (
          <div key={count} className="cart-count-badge">
            <ShoppingBag size={15} />

            {count} {count === 1 ? 'item' : 'items'}
          </div>
        )}
      </div>

      {/* EMPTY CART */}
      {!cart.length ? (
        <div className="cart-empty-state">
          <div className="cart-empty-icon">
            <ShoppingBag size={32} />
          </div>

          <h3>Your Table {tableLabel} cart is empty</h3>

          <p>
            Looks like you haven't added anything delicious yet.
            Explore our menu and find your favourites.
          </p>

          <Link
            className="primary-btn cart-browse-btn"
            to="/menu"
          >
            Explore menu
            <ArrowRight size={17} strokeWidth={2.5} />
          </Link>
        </div>
      ) : (
        <>
          {/* DYNAMIC KITCHEN PREPARATION BANNER */}
          <div className="cart-eta-banner">
            <div className="eta-bolt-box">
              <Clock3 size={19} />
            </div>

            <div>
              <strong>
                Estimated preparation: {preparationLabel}
              </strong>

              <span>
                Prepared fresh for Table {tableLabel} by Shri Hari Kitchen
              </span>
            </div>
          </div>

          {/* CART CONTENT */}
          <div className="cart-layout">

            {/* CART ITEMS */}
            <div className="cart-items-section">
              <div className="cart-section-heading">
                <div>
                  <h3>Selected items</h3>
                  <p>
                    Manage your portions and quantities.
                  </p>
                </div>
              </div>

              <div className="cart-list">
                {cart.map((line, index) => {
                  const { item, size, qty } = line;

                  const basePrice = getBasePrice(
                    item,
                    size
                  );

                  const discountedPrice = getDiscountedPrice(
                    item,
                    size
                  );

                  const hasDiscount =
                    getDiscountValue(item) > 0;

                  const lineTotal = discountedPrice * qty;

                  const itemPrepMinutes =
                    getPreparationMinutes(item.prepMinutes);

                  return (
                    <article
                      className="cart-line"
                      key={`${item._id}-${size}`}
                      style={{
                        animationDelay: `${index * 60}ms`,
                      }}
                    >
                      {/* IMAGE */}
                      <div className="cart-line-image">
                        {hasValidImage(item.image) ? (
                          <img
                            src={item.image}
                            alt={item.name}
                          />
                        ) : (
                          <div className="cart-fallback-thumb">
                            <UtensilsCrossed size={20} />
                          </div>
                        )}
                      </div>

                      {/* ITEM DETAILS */}
                      <div className="cart-line-info">
                        <div className="cart-item-title-row">
                          <h4>{item.name}</h4>

                          <span className="cart-portion-tag">
                            {size === 'half' ? 'Half' : 'Full'}
                          </span>
                        </div>

                        <div className="cart-item-price">
                          <strong>
                            {formatPrice(discountedPrice)}
                          </strong>

                          {hasDiscount &&
                            discountedPrice < basePrice && (
                              <del>
                                {formatPrice(basePrice)}
                              </del>
                            )}

                          <span>per portion</span>
                        </div>

                        {/* ITEM PREPARATION TIME */}
                        <div className="cart-item-prep-time">
                          <Clock3 size={13} />

                          <span>
                            Prep time: {itemPrepMinutes} min
                          </span>
                        </div>

                        {/* QUANTITY STEPPER */}
                        <div className="cart-line-bottom">
                          <div className="cart-quantity-control">
                            <button
                              type="button"
                              onClick={() =>
                                update(
                                  item._id,
                                  size,
                                  qty - 1
                                )
                              }
                              aria-label={`Decrease ${item.name} quantity`}
                            >
                              {qty === 1 ? (
                                <Trash2 size={14} />
                              ) : (
                                <Minus
                                  size={14}
                                  strokeWidth={3}
                                />
                              )}
                            </button>

                            <span key={qty}>{qty}</span>

                            <button
                              type="button"
                              onClick={() =>
                                update(
                                  item._id,
                                  size,
                                  qty + 1
                                )
                              }
                              aria-label={`Increase ${item.name} quantity`}
                            >
                              <Plus
                                size={14}
                                strokeWidth={3}
                              />
                            </button>
                          </div>

                          {qty === 1 && (
                            <small className="cart-remove-hint">
                              Tap trash to remove
                            </small>
                          )}
                        </div>
                      </div>

                      {/* LINE TOTAL */}
                      <div className="cart-line-total">
                        <strong>
                          {formatPrice(lineTotal)}
                        </strong>
                      </div>
                    </article>
                  );
                })}
              </div>

              <Link to="/menu" className="cart-add-more">
                <Plus size={16} strokeWidth={2.6} />
                Add more items
              </Link>
            </div>

            {/* BILL SUMMARY */}
            <aside className="cart-summary">
              <div className="cart-summary-heading">
                <h3>Bill details</h3>

                <span>{count} items</span>
              </div>

              <div className="cart-summary-row">
                <span>Items total</span>

                <strong>{formatPrice(total)}</strong>
              </div>

              {totalSavings > 0 && (
                <div className="cart-summary-row cart-summary-savings">
                  <span>
                    <Sparkles size={13} />
                    Offer savings
                  </span>

                  <strong>
                    -{formatPrice(totalSavings)}
                  </strong>
                </div>
              )}

              <div className="cart-summary-row cart-summary-muted">
                <span>Table service charge</span>

                <strong className="free-tag">FREE</strong>
              </div>

              {/* PREPARATION ESTIMATE */}
              <div className="cart-summary-row cart-summary-muted">
                <span>
                  <Clock3 size={13} />
                  Estimated preparation
                </span>

                <strong>
                  {preparationLabel}
                </strong>
              </div>

              <div className="cart-summary-divider" />

              <div className="cart-summary-total">
                <span>To pay</span>

                <strong>{formatPrice(total)}</strong>
              </div>

              <button
                type="button"
                className="primary-btn full-btn cart-checkout-btn"
                onClick={() => nav('/checkout')}
              >
                <div className="btn-price-stack">
                  <strong>{formatPrice(total)}</strong>

                  <small>
                    TOTAL · TABLE {tableLabel}
                  </small>
                </div>

                <span className="btn-cta-label">
                  Continue to checkout

                  <ArrowRight
                    size={17}
                    strokeWidth={2.6}
                  />
                </span>
              </button>

              <div className="cart-secure-note">
                <ShieldCheck size={15} />

                <span>
                  Review your order before payment.
                </span>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
