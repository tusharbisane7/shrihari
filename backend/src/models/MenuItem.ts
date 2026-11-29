
import { Schema, model } from 'mongoose';

const schema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: '',
    },

    image: {
      type: String,
      default: '',
    },

    halfPrice: {
      type: Number,
      min: 0,
      default: null,
    },

    fullPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    // percentage = 10 means 10% off
    // flat = 10 means ₹10 off
    discountType: {
      type: String,
      enum: ['percentage', 'flat'],
      default: 'percentage',
    },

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

    prepMinutes: {
      type: Number,
      default: 10,
      min: 0,
    },

    available: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export default model('MenuItem', schema);
