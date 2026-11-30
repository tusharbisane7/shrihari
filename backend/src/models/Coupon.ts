
import mongoose, {
  Schema,
  Document,
  Model,
} from 'mongoose';

// =====================================================
// TYPES
// =====================================================

export const COUPON_TYPES = [
  'percentage',
  'flat',
] as const;

export type CouponType =
  (typeof COUPON_TYPES)[number];

export interface ICoupon extends Document {
  code: string;
  description: string;

  discountType: CouponType;
  discountValue: number;

  minOrderAmount: number;
  maxDiscount: number | null;

  startsAt: Date;
  expiresAt: Date;

  usageLimit: number | null;
  usedCount: number;

  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

// =====================================================
// SCHEMA
// =====================================================

const CouponSchema = new Schema<ICoupon>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: /^[A-Z0-9-]+$/,
      index: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },

    discountType: {
      type: String,
      enum: COUPON_TYPES,
      required: true,
    },

    discountValue: {
      type: Number,
      required: true,
      min: 0.01,
    },

    minOrderAmount: {
      type: Number,
      min: 0,
      default: 0,
    },

    maxDiscount: {
      type: Number,
      min: 0,
      default: null,
    },

    startsAt: {
      type: Date,
      required: true,
      default: Date.now,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    usageLimit: {
      type: Number,
      min: 1,
      default: null,
    },

    usedCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// =====================================================
// VALIDATION
// =====================================================

CouponSchema.pre('validate', function () {
  if (
    this.discountType === 'percentage' &&
    this.discountValue > 100
  ) {
    this.invalidate(
      'discountValue',
      'Percentage discount cannot exceed 100%.'
    );
  }

  if (
    this.discountType === 'flat' &&
    this.maxDiscount !== null
  ) {
    this.invalidate(
      'maxDiscount',
      'Maximum discount is only allowed for percentage coupons.'
    );
  }

  if (
    this.expiresAt &&
    this.startsAt &&
    this.expiresAt <= this.startsAt
  ) {
    this.invalidate(
      'expiresAt',
      'Expiry date must be after the start date.'
    );
  }

  if (
    this.usageLimit !== null &&
    this.usageLimit !== undefined &&
    this.usageLimit < this.usedCount
  ) {
    this.invalidate(
      'usageLimit',
      'Usage limit cannot be lower than existing uses.'
    );
  }
});

// =====================================================
// INDEXES
// =====================================================

CouponSchema.index({
  isActive: 1,
  startsAt: 1,
  expiresAt: 1,
});

// =====================================================
// MODEL
// =====================================================

const Coupon: Model<ICoupon> =
  (mongoose.models.Coupon as Model<ICoupon>) ||
  mongoose.model<ICoupon>('Coupon', CouponSchema);

export default Coupon;
