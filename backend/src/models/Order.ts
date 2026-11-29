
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
    },

    at: {
      type: Date,
      default: Date.now,
    },

    note: {
      type: String,
      default: '',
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

    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items: unknown[]) => items.length > 0,
        message: 'An order must contain at least one item.',
      },
    },

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    total: {
      type: Number,
      required: true,
      min: 0,
    },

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
