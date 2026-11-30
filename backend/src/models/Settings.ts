
import { Schema, model } from 'mongoose';

// =====================================================
// DEFAULT RECEIPT SETTINGS
// =====================================================

const defaultReceiptSettings = {
  paperWidth: '80mm',
  template: 'classic',
  fontFamily: 'monospace',
  fontSize: 12,
  fontWeight: 'normal',
  alignment: 'center',

  showLogo: true,
  showShopName: true,
  showAddress: true,
  showPincode: true,
  showPhone: true,

  showOrderNumber: true,
  showDate: true,
  showTime: true,
  showTable: true,
  showCustomer: true,

  showItems: true,
  showItemPrice: true,
  showQuantity: true,
  showSubtotal: true,
  showDiscount: true,
  showTotal: true,

  showPaymentMethod: true,
  showPaymentStatus: true,
  showUPI: false,

  showBarcode: true,
  barcodeType: 'CODE128',
  barcodeValue: 'ORDER_NUMBER',

  thankYouMessage: 'Thank you for visiting!',
  footerText: 'Please visit again.',
  customHeader: '',
  customFooter: '',

  compactMode: false,
  boldShopName: true,
  boldTotal: true,
  dashedDivider: true,
};

// =====================================================
// DEFAULT WEEKLY SHOP TIMINGS
// day: 0 = Sunday, 1 = Monday ... 6 = Saturday
// =====================================================

const defaultShopTimings = [
  {
    day: 0,
    isOpen: true,
    openTime: '09:00',
    closeTime: '22:00',
  },
  {
    day: 1,
    isOpen: true,
    openTime: '09:00',
    closeTime: '22:00',
  },
  {
    day: 2,
    isOpen: true,
    openTime: '09:00',
    closeTime: '22:00',
  },
  {
    day: 3,
    isOpen: true,
    openTime: '09:00',
    closeTime: '22:00',
  },
  {
    day: 4,
    isOpen: true,
    openTime: '09:00',
    closeTime: '22:00',
  },
  {
    day: 5,
    isOpen: true,
    openTime: '09:00',
    closeTime: '22:00',
  },
  {
    day: 6,
    isOpen: true,
    openTime: '09:00',
    closeTime: '22:00',
  },
];

// =====================================================
// SHOP TIMING SCHEMA
// =====================================================

const shopTimingSchema = new Schema(
  {
    day: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },

    isOpen: {
      type: Boolean,
      default: true,
    },

    openTime: {
      type: String,
      default: '09:00',
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },

    closeTime: {
      type: String,
      default: '22:00',
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
  },
  {
    _id: false,
  }
);

// =====================================================
// MAIN SETTINGS SCHEMA
// =====================================================

const settingsSchema = new Schema(
  {
    // -----------------------------------------------
    // RESTAURANT INFORMATION
    // -----------------------------------------------

    restaurantName: {
      type: String,
      default: 'QR Dine',
      trim: true,
    },

    logo: {
      type: String,
      default: '',
    },

    address: {
      type: String,
      default: '',
      trim: true,
    },

    pincode: {
      type: String,
      default: '',
      trim: true,
    },

    phone: {
      type: String,
      default: '',
      trim: true,
    },

    // -----------------------------------------------
    // PAYMENT INFORMATION
    // -----------------------------------------------

    upiId: {
      type: String,
      default: 'restaurant@upi',
      trim: true,
    },

    // -----------------------------------------------
    // CUSTOMER SESSION
    // -----------------------------------------------

    sessionHours: {
      type: Number,
      enum: [1, 3, 5, 8],
      default: 5,
    },

    // -----------------------------------------------
    // SHOP AVAILABILITY
    // -----------------------------------------------

    shopStatus: {
      type: String,
      enum: ['auto', 'open', 'closed'],
      default: 'auto',
    },

    // -----------------------------------------------
    // WEEKLY SHOP TIMINGS
    // -----------------------------------------------

    shopTimings: {
      type: [shopTimingSchema],
      default: () =>
        defaultShopTimings.map((timing) => ({ ...timing })),
      validate: {
        validator: (timings: typeof defaultShopTimings) => {
          if (!Array.isArray(timings) || timings.length !== 7) {
            return false;
          }

          const days = timings.map((timing) => timing.day);

          return new Set(days).size === 7 &&
            days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6);
        },
        message: 'Shop timings must contain all seven unique days.',
      },
    },

    // -----------------------------------------------
    // WIFI INFORMATION
    // -----------------------------------------------

    wifiSSID: {
      type: String,
      default: '',
    },

    wifiPassword: {
      type: String,
      default: '',
      select: false,
    },

    // -----------------------------------------------
    // RECEIPT INFORMATION
    // -----------------------------------------------

    receiptFooter: {
      type: String,
      default: 'Thank you for visiting!',
    },

    receiptSettings: {
      type: Schema.Types.Mixed,
      default: () => ({ ...defaultReceiptSettings }),
    },
  },
  {
    timestamps: true,
  }
);

// =====================================================
// MODEL
// =====================================================

const Settings = model('Settings', settingsSchema);

export default Settings;
