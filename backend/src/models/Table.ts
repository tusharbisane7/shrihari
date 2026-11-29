
import { Schema, model } from 'mongoose';

const tableSchema = new Schema(
  {
    tableNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    active: {
      type: Boolean,
      default: true,
    },

    qrUrl: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

tableSchema.index({ tableNumber: 1 }, { unique: true });

export default model('Table', tableSchema);
