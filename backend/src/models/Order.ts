
import {
  Schema,
  model,
  type InferSchemaType,
} from 'mongoose';

export const PAYMENT_STATUSES = [
  'pending',
  'verification',
  'received',
  'paid',
  'failed',
  'refunded',
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const COOKING_PREFERENCES = [
  'regular',
  'less-spicy',
  'extra-spicy',
  'less-oil',
  'extra-crispy',
] as const;

export type CookingPreference =
  (typeof COOKING_PREFERENCES)[number];

export const COUPON_TYPES = [
  'percentage',
  'flat',
] as const;

export type CouponType = (typeof COUPON_TYPES)[number];

// =====================================================
// ORDER ITEM SCHEMA
// =====================================================

const orderItemSchema = new Schema(
  {
    menuItem: {
      type: Schema.Types.ObjectId,
      ref: 'MenuItem',
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    size: {
      type: String,
      default: 'full',
      trim: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    discount: {
      type: Number,
      default: 0,
      min: 0,
    },

    image: {
      type: String,
      default: '',
    },

    prepMinutes: {
      type: Number,
      default: 10,
      min: 0,
    },
  },
  { _id: false }
);

// =====================================================
// ORDER STATUS HISTORY
// =====================================================

const orderStatusHistorySchema = new Schema(
  {
    status: {
      type: String,
      required: true,
      trim: true,
    },

    at: {
      type: Date,
      default: Date.now,
    },

    note: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { _id: false }
);

// =====================================================
// COUPON SNAPSHOT SCHEMA
// Saves coupon details at the time of ordering.
// =====================================================

const orderCouponSchema = new Schema(
  {
    code: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },

    discountType: {
      type: String,
      enum: COUPON_TYPES,
    },

    discountValue: {
      type: Number,
      min: 0,
      default: 0,
    },

    discountAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  { _id: false }
);

// =====================================================
// MAIN ORDER SCHEMA
// =====================================================

const orderSchema = new Schema(
  {
    invoiceNo: {
      type: String,
      trim: true,
    },

    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
    },

    tableNumber: {
      type: String,
      required: true,
      trim: true,
    },

    sessionId: {
      type: String,
      required: true,
      index: true,
    },

    // -----------------------------------------------
    // ORDER ITEMS
    // -----------------------------------------------

    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items: unknown[]) => items.length > 0,
        message: 'An order must contain at least one item.',
      },
    },

    // -----------------------------------------------
    // COOKING PREFERENCES
    // -----------------------------------------------

    cookingPreferences: {
      type: [
        {
          type: String,
          enum: COOKING_PREFERENCES,
        },
      ],
      default: [],
      validate: {
        validator: (preferences: string[]) =>
          preferences.length <= COOKING_PREFERENCES.length &&
          new Set(preferences).size === preferences.length,
        message: 'Invalid or duplicate cooking preferences.',
      },
    },

    cookingInstructions: {
      type: String,
      trim: true,
      default: '',
      maxlength: [
        500,
        'Cooking instructions cannot exceed 500 characters.',
      ],
    },

    // -----------------------------------------------
    // PRICE BREAKDOWN
    // -----------------------------------------------

    // Item total before item-level discounts.
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    // Savings from menu item discounts.
    itemDiscount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Coupon information saved with this order.
    coupon: {
      type: orderCouponSchema,
      default: null,
    },

    // Actual amount deducted by coupon.
    couponDiscount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Final amount payable after all discounts.
    total: {
      type: Number,
      required: true,
      min: 0,
    },

    // -----------------------------------------------
    // PAYMENT
    // -----------------------------------------------

    utr: {
      type: String,
      trim: true,
      default: '',
    },

    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'pending',
      lowercase: true,
      trim: true,
    },

    // -----------------------------------------------
    // ORDER STATUS
    // -----------------------------------------------

    status: {
      type: String,
      default: 'Payment verification',
      index: true,
      trim: true,
    },

    statusHistory: {
      type: [orderStatusHistorySchema],
      default: [],
    },

    // -----------------------------------------------
    // PREPARATION AND DELIVERY ESTIMATES
    // -----------------------------------------------

    estimatedMinutes: {
      type: Number,
      default: 20,
      min: 0,
    },

    estimatedReadyAt: {
      type: Date,
      default: null,
    },

    sessionExpiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// =====================================================
// INDEXES
// =====================================================

orderSchema.index({
  sessionId: 1,
  createdAt: -1,
});

orderSchema.index(
  { invoiceNo: 1 },
  {
    unique: true,
    partialFilterExpression: {
      invoiceNo: { $type: 'string' },
    },
  }
);

// =====================================================
// TYPES AND EXPORT
// =====================================================

export type OrderData = InferSchemaType<typeof orderSchema>;

const Order = model('Order', orderSchema);

export default Order;
