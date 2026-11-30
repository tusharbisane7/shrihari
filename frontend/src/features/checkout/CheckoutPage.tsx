
import { useEffect, useMemo, useState } from 'react';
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
  TicketPercent,
  Tag,
  X,
  ChefHat,
  MessageSquareText,
  LoaderCircle,
  Check,
  PartyPopper,
} from 'lucide-react';

import { useCart } from '../../hooks/useCart';

import {
  getSession,
  customerRequest,
} from '../../utils/session';

import {
  getBasePrice,
  getDiscountedPrice,
  getDiscountValue,
} from '../../services/menu';

import SectionTitle from '../../components/SectionTitle';

import './Checkout.scss';

// =====================================================
// TYPES
// =====================================================

type CookingPreference =
  | 'regular'
  | 'less-spicy'
  | 'extra-spicy'
  | 'less-oil'
  | 'extra-crispy';

interface AppliedCoupon {
  code: string;
  description?: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  discountAmount: number;
  maxDiscount?: number | null;
}

interface CouponResponse {
  success: boolean;
  message?: string;
  coupon?: AppliedCoupon;
  subtotal?: number;
  total?: number;
  discount?: number;
}

interface CheckoutDetails {
  cookingPreferences: CookingPreference[];
  cookingInstructions: string;
  couponCode: string;
  couponDiscount: number;
  subtotal: number;
  total: number;
}

// =====================================================
// COOKING OPTIONS
// =====================================================

const COOKING_OPTIONS: {
  value: CookingPreference;
  label: string;
  description: string;
}[] = [
  {
    value: 'regular',
    label: 'Regular preparation',
    description: 'Our chef’s standard preparation',
  },
  {
    value: 'less-spicy',
    label: 'Less spicy',
    description: 'Mild spices and flavour',
  },
  {
    value: 'extra-spicy',
    label: 'Extra spicy',
    description: 'A little extra heat',
  },
  {
    value: 'less-oil',
    label: 'Less oil',
    description: 'Use less oil while preparing',
  },
  {
    value: 'extra-crispy',
    label: 'Extra crispy',
    description: 'A crispier preparation',
  },
];

// =====================================================
// COMPONENT
// =====================================================

export default function CheckoutPage() {
  const c = useCart();
  const s = getSession();
  const nav = useNavigate();

  const [cookingPreferences, setCookingPreferences] =
    useState<CookingPreference[]>([]);

  const [cookingInstructions, setCookingInstructions] =
    useState('');

  const [couponCode, setCouponCode] = useState('');

  const [appliedCoupon, setAppliedCoupon] =
    useState<AppliedCoupon | null>(null);

  const [couponDiscount, setCouponDiscount] = useState(0);

  const [appliedSubtotal, setAppliedSubtotal] =
    useState<number | null>(null);

  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');

  const [showSavingsPopup, setShowSavingsPopup] =
    useState(false);

  const tableLabel =
    s?.table || localStorage.getItem('qrTable') || '2';

  // ===================================================
  // PRICE CALCULATIONS
  // ===================================================

  const originalTotal = useMemo(
    () =>
      c.cart.reduce(
        (sum, line) =>
          sum + getBasePrice(line.item, line.size) * line.qty,
        0
      ),
    [c.cart]
  );

  // Cart total already includes menu item discounts.
  const itemDiscount = Math.max(0, originalTotal - c.total);

  const payableTotal = Math.max(
    0,
    Math.round((c.total - couponDiscount) * 100) / 100
  );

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
  // COUPON REMOVAL
  // ===================================================

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    setAppliedSubtotal(null);
    setCouponCode('');
    setCouponError('');
    setCouponSuccess('');
    setShowSavingsPopup(false);
  };

  // ===================================================
  // APPLY COUPON
  // ===================================================

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();

    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    if (!Number.isFinite(c.total) || c.total <= 0) {
      setCouponError('Your order amount is invalid.');
      return;
    }

    if (couponLoading) return;

    setCouponLoading(true);
    setCouponError('');
    setCouponSuccess('');

    try {
      const fetchResponse = await customerRequest(
        '/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({
            code,
            subtotal: c.total,
          }),
        }
      );

      // Convert Fetch Response into JSON.
      const response: CouponResponse =
        await fetchResponse.json();

      if (!fetchResponse.ok || !response.success) {
        throw new Error(
          response.message || 'Unable to apply coupon.'
        );
      }

      if (!response.coupon) {
        throw new Error(
          'Invalid coupon information received.'
        );
      }

      const discount = Number(
        response.coupon.discountAmount ?? response.discount
      );

      if (
        !Number.isFinite(discount) ||
        discount <= 0 ||
        discount > c.total
      ) {
        throw new Error(
          'Invalid coupon discount received.'
        );
      }

      if (
        !response.coupon.code ||
        !['percentage', 'flat'].includes(
          response.coupon.discountType
        )
      ) {
        throw new Error(
          'Invalid coupon information received.'
        );
      }

      // Save applied coupon.
      setAppliedCoupon(response.coupon);
      setCouponDiscount(discount);
      setAppliedSubtotal(c.total);
      setCouponCode(response.coupon.code);

      setCouponSuccess(
        response.message || 'Coupon applied successfully!'
      );

      setCouponError('');

      // Show savings celebration popup.
      setShowSavingsPopup(true);
    } catch (error) {
      setAppliedCoupon(null);
      setCouponDiscount(0);
      setAppliedSubtotal(null);
      setShowSavingsPopup(false);

      setCouponError(
        error instanceof Error
          ? error.message
          : 'Unable to validate coupon. Please try again.'
      );

      setCouponSuccess('');
    } finally {
      setCouponLoading(false);
    }
  };

  // ===================================================
  // COOKING PREFERENCE HANDLER
  // ===================================================

  const toggleCookingPreference = (
    preference: CookingPreference
  ) => {
    setCookingPreferences((current) => {
      if (current.includes(preference)) {
        return current.filter(
          (item) => item !== preference
        );
      }

      return [...current, preference];
    });
  };

  // ===================================================
  // INVALIDATE COUPON WHEN CART CHANGES
  // ===================================================

  useEffect(() => {
    if (
      appliedCoupon &&
      appliedSubtotal !== null &&
      Math.abs(c.total - appliedSubtotal) > 0.009
    ) {
      setAppliedCoupon(null);
      setCouponDiscount(0);
      setAppliedSubtotal(null);
      setCouponSuccess('');
      setShowSavingsPopup(false);

      setCouponError(
        'Your cart has changed. Please apply the coupon again.'
      );
    }
  }, [c.total, appliedCoupon, appliedSubtotal]);

  // ===================================================
  // CONTINUE TO PAYMENT
  // ===================================================

  const continueToPayment = () => {
    if (!c.cart.length) return;

    if (
      c.total <= 0 ||
      !Number.isFinite(c.total)
    ) {
      setCouponError('Your order amount is invalid.');
      return;
    }

    if (cookingInstructions.trim().length > 500) {
      setCouponError(
        'Cooking instructions cannot exceed 500 characters.'
      );
      return;
    }

    const checkoutDetails: CheckoutDetails = {
      cookingPreferences,
      cookingInstructions: cookingInstructions.trim(),
      couponCode: appliedCoupon?.code || '',
      couponDiscount,
      subtotal: c.total,
      total: payableTotal,
    };

    sessionStorage.setItem(
      'qrCheckoutDetails',
      JSON.stringify(checkoutDetails)
    );

    nav('/payment', {
      state: {
        checkoutDetails,
      },
    });
  };

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="page-wrap checkout-page">

      {/* BACK NAVIGATION */}

      <Link
        className="back-link checkout-back-link"
        to="/cart"
      >
        <ArrowLeft size={16} strokeWidth={2.5} />
        <span>Back to cart</span>
      </Link>

      {/* PAGE HEADER */}

      <div className="checkout-heading">
        <div>
          <span className="checkout-eyebrow">
            ALMOST THERE
          </span>

          <SectionTitle
            title="Checkout"
            description="Review your order before proceeding to payment."
          />
        </div>

        <div className="checkout-step-indicator">
          <span className="checkout-step completed">
            <CheckCircle2 size={14} />
            <span>Cart</span>
          </span>

          <span className="checkout-step-line active" />

          <span className="checkout-step current">
            <span>2</span>
            <span>Checkout</span>
          </span>

          <span className="checkout-step-line" />

          <span className="checkout-step">
            <span>3</span>
            <span>Payment</span>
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

          <p>
            Add some delicious dishes before proceeding to checkout.
          </p>

          <Link
            to="/menu"
            className="checkout-primary-btn"
          >
            <span>Browse menu</span>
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
                  <p>
                    Your order will be served directly at your table.
                  </p>
                </div>

                <span className="checkout-confirmed">
                  <i aria-hidden="true" />
                  <span>Confirmed</span>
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

                <Link
                  to="/cart"
                  className="checkout-edit-link"
                >
                  Edit
                </Link>
              </div>

              <div className="checkout-items">
                {c.cart.map((line) => {
                  const { item, size, qty } = line;

                  const basePrice = getBasePrice(item, size);
                  const finalPrice = getDiscountedPrice(item, size);

                  const hasDiscount =
                    getDiscountValue(item) > 0 &&
                    finalPrice < basePrice;

                  return (
                    <div
                      className="checkout-item"
                      key={`${item._id}-${size}`}
                    >
                      <div className="checkout-item-image">
                        {hasValidImage(item.image) ? (
                          <img
                            src={item.image}
                            alt={item.name}
                          />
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

                          {hasDiscount && (
                            <del>{formatPrice(basePrice)}</del>
                          )}
                        </div>
                      </div>

                      <div className="checkout-item-total">
                        {formatPrice(finalPrice * qty)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <Link
                to="/menu"
                className="checkout-add-more"
              >
                <Plus size={15} strokeWidth={2.8} />
                <span>Add more items</span>
              </Link>
            </section>

            {/* COOKING PREFERENCES */}

            <section
              className="checkout-card checkout-cooking-card"
              style={{ animationDelay: '130ms' }}
            >
              <div className="checkout-card-heading">
                <div className="checkout-heading-icon">
                  <ChefHat size={18} />
                </div>

                <div>
                  <h3>Cooking preferences</h3>
                  <p>
                    Let our kitchen know how you prefer your food.
                  </p>
                </div>

                <span className="checkout-optional-label">
                  OPTIONAL
                </span>
              </div>

              <div className="checkout-cooking-options">
                {COOKING_OPTIONS.map((option) => {
                  const selected =
                    cookingPreferences.includes(option.value);

                  return (
                    <button
                      type="button"
                      key={option.value}
                      className={`checkout-cooking-option ${
                        selected ? 'selected' : ''
                      }`}
                      onClick={() =>
                        toggleCookingPreference(option.value)
                      }
                      aria-pressed={selected}
                    >
                      <span className="checkout-cooking-check">
                        {selected && <Check size={13} />}
                      </span>

                      <span className="checkout-cooking-option-info">
                        <strong>{option.label}</strong>
                        <small>{option.description}</small>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="checkout-instructions">
                <label htmlFor="cooking-instructions">
                  <MessageSquareText size={16} />
                  <span>Additional instructions</span>
                  <span>Optional</span>
                </label>

                <textarea
                  id="cooking-instructions"
                  value={cookingInstructions}
                  onChange={(event) =>
                    setCookingInstructions(
                      event.target.value.slice(0, 500)
                    )
                  }
                  placeholder="E.g. Please serve chutney separately, avoid extra garnish..."
                  rows={3}
                  maxLength={500}
                />

                <div className="checkout-instructions-footer">
                  <span>
                    Your instructions will be shared with our kitchen.
                  </span>

                  <small>
                    {cookingInstructions.length}/500
                  </small>
                </div>
              </div>
            </section>

            {/* COUPON SECTION */}

            <section
              className="checkout-card checkout-coupon-card"
              style={{ animationDelay: '160ms' }}
            >
              <div className="checkout-card-heading">
                <div className="checkout-heading-icon">
                  <TicketPercent size={18} />
                </div>

                <div>
                  <h3>Offers &amp; coupons</h3>
                  <p>
                    Have a coupon? Apply it to save on your order.
                  </p>
                </div>
              </div>

              {!appliedCoupon ? (
                <>
                  <div className="checkout-coupon-input-row">
                    <div className="checkout-coupon-input-wrap">
                      <Tag size={17} />

                      <input
                        type="text"
                        value={couponCode}
                        onChange={(event) => {
                          setCouponCode(
                            event.target.value.toUpperCase()
                          );

                          setCouponError('');
                          setCouponSuccess('');
                        }}
                        placeholder="Enter coupon code"
                        maxLength={30}
                        autoComplete="off"
                      />
                    </div>

                    <button
                      type="button"
                      className="checkout-coupon-apply"
                      onClick={applyCoupon}
                      disabled={
                        couponLoading ||
                        !couponCode.trim()
                      }
                    >
                      {couponLoading ? (
                        <LoaderCircle
                          size={17}
                          className="checkout-spin"
                        />
                      ) : (
                        'Apply'
                      )}
                    </button>
                  </div>

                  {couponError && (
                    <div className="checkout-coupon-message error">
                      <X size={15} />
                      <span>{couponError}</span>
                    </div>
                  )}

                  {couponSuccess && (
                    <div className="checkout-coupon-message success">
                      <CheckCircle2 size={15} />
                      <span>{couponSuccess}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="checkout-applied-coupon">
                  <div className="checkout-applied-coupon-icon">
                    <CheckCircle2 size={21} />
                  </div>

                  <div className="checkout-applied-coupon-info">
                    <strong>{appliedCoupon.code}</strong>

                    <span>
                      {appliedCoupon.description ||
                        'Coupon applied successfully'}
                    </span>

                    <small>
                      You saved {formatPrice(couponDiscount)}
                    </small>
                  </div>

                  <button
                    type="button"
                    onClick={removeCoupon}
                    className="checkout-remove-coupon"
                    aria-label="Remove coupon"
                  >
                    <X size={18} />
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* RIGHT ORDER SUMMARY */}

          <aside className="checkout-sidebar">
            <div
              className="checkout-summary-card"
              style={{ animationDelay: '190ms' }}
            >
              <div className="checkout-summary-title">
                <h3>Payment summary</h3>
                <span>Order breakdown</span>
              </div>

              <div className="checkout-summary-row">
                <span>Subtotal</span>
                <strong>{formatPrice(originalTotal)}</strong>
              </div>

              {itemDiscount > 0 && (
                <div className="checkout-summary-row checkout-savings">
                  <span>
                    <Sparkles size={13} />
                    <span>Item discounts</span>
                  </span>

                  <strong>
                    - {formatPrice(itemDiscount)}
                  </strong>
                </div>
              )}

              {couponDiscount > 0 && (
                <div className="checkout-summary-row checkout-savings checkout-coupon-savings">
                  <span>
                    <TicketPercent size={13} />
                    <span>Coupon discount</span>
                  </span>

                  <strong>
                    - {formatPrice(couponDiscount)}
                  </strong>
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
                  <small>Inclusive of all discounts</small>
                </div>

                <strong>{formatPrice(payableTotal)}</strong>
              </div>

              <button
                type="button"
                className="checkout-primary-btn checkout-pay-btn"
                onClick={continueToPayment}
                disabled={
                  c.cart.length === 0 ||
                  couponLoading ||
                  payableTotal <= 0
                }
              >
                <div className="btn-price-stack">
                  <strong>{formatPrice(payableTotal)}</strong>
                  <small>TABLE {tableLabel}</small>
                </div>

                <span className="btn-cta-text">
                  <span>Continue to payment</span>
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

            {/* HELP CARD */}

            <div
              className="checkout-help-card"
              style={{ animationDelay: '220ms' }}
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

      {/* =================================================
          COUPON SAVINGS CELEBRATION POPUP
      ================================================= */}

      {showSavingsPopup && appliedCoupon && (
        <div
          className="checkout-savings-overlay"
          onClick={() => setShowSavingsPopup(false)}
        >
          <div
            className="checkout-savings-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="savings-popup-title"
          >
            <button
              type="button"
              className="checkout-savings-close"
              onClick={() => setShowSavingsPopup(false)}
              aria-label="Close savings popup"
            >
              <X size={20} />
            </button>

            <div className="checkout-savings-celebration-icon">
              <PartyPopper size={34} />
            </div>

            <span className="checkout-savings-eyebrow">
              COUPON APPLIED SUCCESSFULLY
            </span>

            <h2 id="savings-popup-title">
              Wow! You saved
            </h2>

            <div className="checkout-savings-amount">
              {formatPrice(couponDiscount)}
            </div>

            <p className="checkout-savings-description">
              That's a great deal! Your discount has been
              successfully applied to your order.
            </p>

            <div className="checkout-savings-coupon">
              <TicketPercent size={18} />
              <strong>{appliedCoupon.code}</strong>
              <CheckCircle2 size={17} />
            </div>

            <div className="checkout-savings-breakdown">
              <div>
                <span>Order amount</span>
                <strong>{formatPrice(c.total)}</strong>
              </div>

              <div>
                <span>Coupon savings</span>
                <strong className="saved">
                  - {formatPrice(couponDiscount)}
                </strong>
              </div>

              <div className="final">
                <span>New payable amount</span>
                <strong>{formatPrice(payableTotal)}</strong>
              </div>
            </div>

            <button
              type="button"
              className="checkout-savings-continue"
              onClick={() => setShowSavingsPopup(false)}
            >
              Awesome, continue
              <ArrowRight size={17} />
            </button>

            <span className="checkout-savings-footer">
              Enjoy your delicious meal!
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
