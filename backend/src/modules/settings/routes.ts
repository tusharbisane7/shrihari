
import { Router, type Request, type Response } from 'express';
import Settings from '../../models/Settings.js';

const router = Router();

const ALLOWED_SESSION_HOURS = [1, 3, 5, 8];

const allowedStringFields = [
  'restaurantName',
  'logo',
  'address',
  'pincode',
  'phone',
  'upiId',
  'wifiSSID',
  'wifiPassword',
  'receiptFooter',
] as const;

const DEFAULT_RECEIPT_SETTINGS = {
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

const booleanReceiptFields = [
  'showLogo',
  'showShopName',
  'showAddress',
  'showPincode',
  'showPhone',

  'showOrderNumber',
  'showDate',
  'showTime',
  'showTable',
  'showCustomer',

  'showItems',
  'showItemPrice',
  'showQuantity',
  'showSubtotal',
  'showDiscount',
  'showTotal',

  'showPaymentMethod',
  'showPaymentStatus',
  'showUPI',

  'showBarcode',

  'compactMode',
  'boldShopName',
  'boldTotal',
  'dashedDivider',
] as const;

const stringReceiptFields = [
  'template',
  'fontFamily',
  'fontWeight',
  'alignment',
  'barcodeType',
  'barcodeValue',
  'thankYouMessage',
  'footerText',
  'customHeader',
  'customFooter',
] as const;

const allowedPaperWidths = ['58mm', '80mm'];

const allowedTemplates = [
  'classic',
  'modern',
  'compact',
];

const allowedFontFamilies = [
  'monospace',
  'Arial',
  'Courier New',
  'sans-serif',
];

const allowedFontWeights = [
  'normal',
  'bold',
];

const allowedAlignments = [
  'left',
  'center',
  'right',
];

const allowedBarcodeTypes = [
  'CODE128',
  'QR',
];

function sanitizeReceiptSettings(
  input: unknown,
  existing: Record<string, unknown> = {}
): Record<string, unknown> | null {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input)
  ) {
    return null;
  }

  const body = input as Record<string, unknown>;

  const updates: Record<string, unknown> = {
    ...existing,
  };

  // Paper width
  if (body.paperWidth !== undefined) {
    if (!allowedPaperWidths.includes(String(body.paperWidth))) {
      return null;
    }

    updates.paperWidth = body.paperWidth;
  }

  // Template
  if (body.template !== undefined) {
    if (!allowedTemplates.includes(String(body.template))) {
      return null;
    }

    updates.template = body.template;
  }

  // Font family
  if (body.fontFamily !== undefined) {
    if (!allowedFontFamilies.includes(String(body.fontFamily))) {
      return null;
    }

    updates.fontFamily = body.fontFamily;
  }

  // Font size
  if (body.fontSize !== undefined) {
    const fontSize = Number(body.fontSize);

    if (
      !Number.isFinite(fontSize) ||
      fontSize < 8 ||
      fontSize > 24
    ) {
      return null;
    }

    updates.fontSize = fontSize;
  }

  // Font weight
  if (body.fontWeight !== undefined) {
    if (!allowedFontWeights.includes(String(body.fontWeight))) {
      return null;
    }

    updates.fontWeight = body.fontWeight;
  }

  // Alignment
  if (body.alignment !== undefined) {
    if (!allowedAlignments.includes(String(body.alignment))) {
      return null;
    }

    updates.alignment = body.alignment;
  }

  // Barcode
  if (body.barcodeType !== undefined) {
    if (!allowedBarcodeTypes.includes(String(body.barcodeType))) {
      return null;
    }

    updates.barcodeType = body.barcodeType;
  }

  // Boolean fields
  for (const field of booleanReceiptFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'boolean') {
        return null;
      }

      updates[field] = body[field];
    }
  }

  // String fields
  for (const field of stringReceiptFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string') {
        return null;
      }

      updates[field] = body[field].trim();
    }
  }

  return updates;
}

// GET /api/settings
router.get('/', async (_req: Request, res: Response) => {
  try {
    let settings = await Settings.findOne()
      .select('-wifiPassword')
      .lean();

    if (!settings) {
      const created = await Settings.create({});

      settings = await Settings.findById(created._id)
        .select('-wifiPassword')
        .lean();
    }

    return res.status(200).json({
      success: true,
      settings,
    });
  } catch (error) {
    console.error('Get restaurant settings error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch restaurant settings.',
    });
  }
});

// PUT /api/settings
router.put('/', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const updates: Record<string, unknown> = {};

    // Existing string settings
    for (const field of allowedStringFields) {
      if (body[field] !== undefined) {
        if (typeof body[field] !== 'string') {
          return res.status(400).json({
            success: false,
            message: `${field} must be a string.`,
          });
        }

        updates[field] = body[field].trim();
      }
    }

    // Restaurant name
    if (
      updates.restaurantName !== undefined &&
      !updates.restaurantName
    ) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant name cannot be empty.',
      });
    }

    // Phone validation
    if (updates.phone) {
      const phone = String(updates.phone);

      if (!/^[+]?[\d\s-]{10,15}$/.test(phone)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid phone number.',
        });
      }
    }

    // Pincode validation
    if (updates.pincode) {
      if (!/^\d{6}$/.test(String(updates.pincode))) {
        return res.status(400).json({
          success: false,
          message: 'Pincode must contain 6 digits.',
        });
      }
    }

    // Session duration
    if (body.sessionHours !== undefined) {
      const sessionHours = Number(body.sessionHours);

      if (!ALLOWED_SESSION_HOURS.includes(sessionHours)) {
        return res.status(400).json({
          success: false,
          message: 'Session duration must be 1, 3, 5 or 8 hours.',
        });
      }

      updates.sessionHours = sessionHours;
    }

    // Receipt settings
    if (body.receiptSettings !== undefined) {
      const currentSettings = await Settings.findOne()
        .select('receiptSettings')
        .lean();

      const existingReceiptSettings =
        (currentSettings?.receiptSettings as
          | Record<string, unknown>
          | undefined) ?? DEFAULT_RECEIPT_SETTINGS;

      const sanitized = sanitizeReceiptSettings(
        body.receiptSettings,
        existingReceiptSettings
      );

      if (!sanitized) {
        return res.status(400).json({
          success: false,
          message: 'Invalid receipt settings. Check the supplied values.',
        });
      }

      updates.receiptSettings = sanitized;
    }

    const settings = await Settings.findOneAndUpdate(
      {},
      {
        $set: updates,
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).select('-wifiPassword');

    return res.status(200).json({
      success: true,
      message: 'Restaurant settings saved successfully.',
      settings,
    });
  } catch (error) {
    console.error('Update restaurant settings error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to save restaurant settings.',
    });
  }
});

export default router;
