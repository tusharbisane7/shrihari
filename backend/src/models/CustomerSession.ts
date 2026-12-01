
import {
  Schema,
  model,
  type InferSchemaType,
} from 'mongoose';

// =====================================================
// SESSION STATUS
// =====================================================

export const SESSION_STATUSES = [
  'active',
  'ordered',
  'expired',
] as const;

export type SessionStatus =
  (typeof SESSION_STATUSES)[number];

// =====================================================
// CUSTOMER SESSION SCHEMA
// =====================================================

const customerSessionSchema = new Schema(
  {
    // Unique ID shared with customer orders.
    sessionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },

    // SHA-256 hash of the customer's session token.
    // Never store the original token in MongoDB.
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    // Customer information.
    name: {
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

    // When the customer session was created.
    startedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    // Session validity end time.
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },

    // Session lifecycle:
    // active  = no successful order yet
    // ordered = at least one successful order
    // expired = expiresAt has passed
    status: {
      type: String,
      enum: SESSION_STATUSES,
      default: 'active',
      required: true,
      index: true,
    },

    // Number of successfully created orders.
    orderCount: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Order count must be a whole number.',
      },
    },

    // Combined value of all orders in this session.
    totalAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Timestamp of the first successfully created order.
    orderedAt: {
      type: Date,
      default: null,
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

// Session listing sorted by creation time.
customerSessionSchema.index({
  startedAt: -1,
});

// Useful for admin filtering by status and expiry.
customerSessionSchema.index({
  status: 1,
  expiresAt: 1,
});

// =====================================================
// TYPES
// =====================================================

export type CustomerSessionData =
  InferSchemaType<typeof customerSessionSchema>;

// =====================================================
// MODEL
// =====================================================

const CustomerSession = model(
  'CustomerSession',
  customerSessionSchema
);

export default CustomerSession;
