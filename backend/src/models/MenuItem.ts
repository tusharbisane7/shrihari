
import { Schema, model } from 'mongoose';

// =====================================================
// FOOD PREPARATION TIME OPTIONS
// =====================================================

export const PREPARATION_TIME_OPTIONS = [
  2,
  5,
  10,
  15,
  20,
] as const;

export type PreparationTime =
  (typeof PREPARATION_TIME_OPTIONS)[number];

// =====================================================
// MENU ITEM SCHEMA
// =====================================================

const schema = new Schema(
  {
    // Food name
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // Food category
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },

    // Food description
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },

    // Food image URL
    image: {
      type: String,
      default: '',
      trim: true,
    },

    // Half portion price
    halfPrice: {
      type: Number,
      min: 0,
      default: null,
    },

    // Full portion price
    fullPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    // Discount calculation type
    // percentage = 10 means 10% off
    // flat = 10 means ₹10 off
    discountType: {
      type: String,
      enum: ['percentage', 'flat'],
      default: 'percentage',
    },

    // Discount value
    discountValue: {
      type: Number,
      min: 0,
      default: 0,
    },

    // Retained for compatibility with older menu records.
    discount: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    // =================================================
    // FOOD PREPARATION TIME
    // =================================================

    prepMinutes: {
      type: Number,
      enum: {
        values: [...PREPARATION_TIME_OPTIONS],
        message: 'Preparation time must be 2, 5, 10, 15 or 20 minutes.',
      },
      default: 10,
      required: true,
    },

    // Food availability
    available: {
      type: Boolean,
      default: true,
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

schema.index({
  category: 1,
  name: 1,
});

schema.index({
  available: 1,
  category: 1,
});

// =====================================================
// MODEL
// =====================================================

const MenuItem = model('MenuItem', schema);

export default MenuItem;
