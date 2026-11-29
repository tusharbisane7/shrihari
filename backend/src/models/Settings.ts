
import { Schema, model } from 'mongoose';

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

const settingsSchema = new Schema(
  {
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

    upiId: {
      type: String,
      default: 'restaurant@upi',
      trim: true,
    },

    sessionHours: {
      type: Number,
      enum: [1, 3, 5, 8],
      default: 5,
    },

    wifiSSID: {
      type: String,
      default: '',
    },

    wifiPassword: {
      type: String,
      default: '',
      select: false,
    },

    receiptFooter: {
      type: String,
      default: 'Thank you for visiting!',
    },

    // Thermal receipt customization
    receiptSettings: {
      type: Schema.Types.Mixed,
      default: () => ({ ...defaultReceiptSettings }),
    },
  },
  {
    timestamps: true,
  }
);

const Settings = model('Settings', settingsSchema);

export default Settings;
