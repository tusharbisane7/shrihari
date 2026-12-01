
import {
  Schema,
  model,
  type InferSchemaType,
} from 'mongoose';

// =====================================================
// PAYMENT STATUSES
// =====================================================

export const PAYMENT_STATUSES = [
  'pending',
  'verification',
  'received',
  'paid',
  'failed',
  'refunded',
] as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUSES)[number];

// =====================================================
// COOKING PREFERENCES
// =====================================================

export const COOKING_PREFERENCES = [
  'regular',
  'less-spicy',
  'extra-spicy',
  'less-oil',
  'extra-crispy',
] as const;

export type CookingPreference =
  (typeof COOKING_PREFERENCES)[number];

// =====================================================
// COUPON TYPES
// =====================================================

export const COUPON_TYPES = [
  'percentage',
  'flat',
] as const;

export type CouponType =
  (typeof COUPON_TYPES)[number];

// =====================================================
// ORDER ITEM SCHEMA
// =====================================================

const orderItemSchema = new Schema(
  {
    menuItem: {
      type: Schema.Types.ObjectId,
      ref: 'MenuItem',
      default: null,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    size: {
      type: String,
      enum: ['half', 'full'],
      default: 'full',
      trim: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 99,
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a whole number.',
      },
    },

    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    // Per-unit discount amount.
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },

    image: {
      type: String,
      default: '',
      trim: true,
    },

    prepMinutes: {
      type: Number,
      default: 10,
      min: 0,
    },
  },
  {
    _id: false,
  }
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
      required: true,
    },

    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
  },
  {
    _id: false,
  }
);

// =====================================================
// COUPON SNAPSHOT SCHEMA
// Stores coupon details at order creation time.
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
  {
    _id: false,
  }
);

// =====================================================
// MAIN ORDER SCHEMA
// =====================================================

const orderSchema = new Schema(
  {
    // -----------------------------------------------
    // INVOICE AND ORDER IDENTIFICATION
    // -----------------------------------------------

    invoiceNo: {
      type: String,
      trim: true,
      default: undefined,
    },

    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },

    // -----------------------------------------------
    // CUSTOMER INFORMATION
    // -----------------------------------------------

    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },

    tableNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },

    // Links every order placed in the same
    // five-hour customer session.

    sessionId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    // -----------------------------------------------
    // ORDER ITEMS
    // -----------------------------------------------

    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items: unknown[]) =>
          Array.isArray(items) &&
          items.length > 0 &&
          items.length <= 50,

        message:
          'An order must contain between 1 and 50 items.',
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
          preferences.length <=
            COOKING_PREFERENCES.length &&
          new Set(preferences).size ===
            preferences.length,

        message:
          'Invalid or duplicate cooking preferences.',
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

    // Original item total before menu discounts.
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

    // Coupon information stored permanently
    // with the order.
    coupon: {
      type: orderCouponSchema,
      default: null,
    },

    // Actual coupon discount amount.
    couponDiscount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Final payable amount after all discounts.
    total: {
      type: Number,
      required: true,
      min: 0,
    },

    // -----------------------------------------------
    // PAYMENT INFORMATION
    // -----------------------------------------------

    utr: {
      type: String,
      trim: true,
      default: '',
      maxlength: 50,
    },

    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'pending',
      lowercase: true,
      trim: true,
      index: true,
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
    // PREPARATION ESTIMATES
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

    // -----------------------------------------------
    // CUSTOMER SESSION EXPIRATION
    // -----------------------------------------------

    // Snapshot of session expiration at order time.
    // Historical orders remain available after
    // their customer session expires.

    sessionExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// =====================================================
// INDEXES
// =====================================================

// Customer order history.
orderSchema.index({
  sessionId: 1,
  createdAt: -1,
});

// Admin order listing.
orderSchema.index({
  createdAt: -1,
});

// Admin filtering by payment and order status.
orderSchema.index({
  paymentStatus: 1,
  status: 1,
  createdAt: -1,
});

// Unique invoice number.
// Allows multiple orders without an invoice number.

orderSchema.index(
  {
    invoiceNo: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      invoiceNo: {
        $type: 'string',
      },
    },
  }
);

// =====================================================
// TYPES
// =====================================================

export type OrderData =
  InferSchemaType<typeof orderSchema>;

// =====================================================
// MODEL EXPORT
// =====================================================

const Order = model('Order', orderSchema);

export default Order;
