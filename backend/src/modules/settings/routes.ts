
import {
  Router,
  type Request,
  type Response,
} from 'express';

import Settings from '../../models/Settings.js';
import { requireAdmin } from '../../middleware/adminAuth.js';

const router = Router();

// =====================================================
// CONSTANTS
// =====================================================

const ALLOWED_SESSION_HOURS = [1, 3, 5, 8];

const ALLOWED_SHOP_STATUSES = [
  'auto',
  'open',
  'closed',
] as const;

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

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

// =====================================================
// SHOP TIMING TYPE
// =====================================================

interface ShopTimingInput {
  day: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

// =====================================================
// SANITIZE RECEIPT SETTINGS
// =====================================================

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

  if (body.paperWidth !== undefined) {
    if (
      !allowedPaperWidths.includes(
        String(body.paperWidth)
      )
    ) {
      return null;
    }

    updates.paperWidth = body.paperWidth;
  }

  if (body.template !== undefined) {
    if (
      !allowedTemplates.includes(
        String(body.template)
      )
    ) {
      return null;
    }

    updates.template = body.template;
  }

  if (body.fontFamily !== undefined) {
    if (
      !allowedFontFamilies.includes(
        String(body.fontFamily)
      )
    ) {
      return null;
    }

    updates.fontFamily = body.fontFamily;
  }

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

  if (body.fontWeight !== undefined) {
    if (
      !allowedFontWeights.includes(
        String(body.fontWeight)
      )
    ) {
      return null;
    }

    updates.fontWeight = body.fontWeight;
  }

  if (body.alignment !== undefined) {
    if (
      !allowedAlignments.includes(
        String(body.alignment)
      )
    ) {
      return null;
    }

    updates.alignment = body.alignment;
  }

  if (body.barcodeType !== undefined) {
    if (
      !allowedBarcodeTypes.includes(
        String(body.barcodeType)
      )
    ) {
      return null;
    }

    updates.barcodeType = body.barcodeType;
  }

  for (const field of booleanReceiptFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'boolean') {
        return null;
      }

      updates[field] = body[field];
    }
  }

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

// =====================================================
// VALIDATE SHOP TIMINGS
// =====================================================

function validateShopTimings(
  input: unknown
): ShopTimingInput[] | null {
  if (!Array.isArray(input) || input.length !== 7) {
    return null;
  }

  const validDays = new Set<number>();
  const timings: ShopTimingInput[] = [];

  for (const item of input) {
    if (
      !item ||
      typeof item !== 'object' ||
      Array.isArray(item)
    ) {
      return null;
    }

    const timing = item as Record<string, unknown>;

    const day = timing.day;
    const isOpen = timing.isOpen;
    const openTime = timing.openTime;
    const closeTime = timing.closeTime;

    if (
      typeof day !== 'number' ||
      !Number.isInteger(day) ||
      day < 0 ||
      day > 6 ||
      validDays.has(day)
    ) {
      return null;
    }

    if (typeof isOpen !== 'boolean') {
      return null;
    }

    if (
      typeof openTime !== 'string' ||
      !TIME_REGEX.test(openTime)
    ) {
      return null;
    }

    if (
      typeof closeTime !== 'string' ||
      !TIME_REGEX.test(closeTime)
    ) {
      return null;
    }

    validDays.add(day);

    timings.push({
      day,
      isOpen,
      openTime,
      closeTime,
    });
  }

  if (validDays.size !== 7) {
    return null;
  }

  return timings.sort((a, b) => a.day - b.day);
}

// =====================================================
// GET RESTAURANT SETTINGS
// PUBLIC
// GET /api/settings
// =====================================================

router.get(
  '/',
  async (_req: Request, res: Response) => {
    try {
      let settings = await Settings.findOne()
        .select('-wifiPassword')
        .lean();

      if (!settings) {
        const created = await Settings.create({});

        settings = await Settings.findById(
          created._id
        )
          .select('-wifiPassword')
          .lean();
      }

      return res.status(200).json({
        success: true,
        settings,
      });
    } catch (error) {
      console.error(
        'Get restaurant settings error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to fetch restaurant settings.',
      });
    }
  }
);

// =====================================================
// UPDATE RESTAURANT SETTINGS
// ADMIN ONLY
// PUT /api/settings
// =====================================================

router.put(
  '/',
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};

      const updates: Record<string, unknown> = {};

      // -----------------------------------------------
      // EXISTING STRING SETTINGS
      // -----------------------------------------------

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

      // -----------------------------------------------
      // RESTAURANT NAME
      // -----------------------------------------------

      if (
        updates.restaurantName !== undefined &&
        !updates.restaurantName
      ) {
        return res.status(400).json({
          success: false,
          message: 'Restaurant name cannot be empty.',
        });
      }

      // -----------------------------------------------
      // PHONE VALIDATION
      // -----------------------------------------------

      if (updates.phone) {
        const phone = String(updates.phone);

        if (!/^[+]?[\d\s-]{10,15}$/.test(phone)) {
          return res.status(400).json({
            success: false,
            message: 'Please enter a valid phone number.',
          });
        }
      }

      // -----------------------------------------------
      // PINCODE VALIDATION
      // -----------------------------------------------

      if (updates.pincode) {
        if (
          !/^\d{6}$/.test(String(updates.pincode))
        ) {
          return res.status(400).json({
            success: false,
            message: 'Pincode must contain 6 digits.',
          });
        }
      }

      // -----------------------------------------------
      // CUSTOMER SESSION DURATION
      // -----------------------------------------------

      if (body.sessionHours !== undefined) {
        const sessionHours = Number(
          body.sessionHours
        );

        if (
          !ALLOWED_SESSION_HOURS.includes(
            sessionHours
          )
        ) {
          return res.status(400).json({
            success: false,
            message:
              'Session duration must be 1, 3, 5 or 8 hours.',
          });
        }

        updates.sessionHours = sessionHours;
      }

      // -----------------------------------------------
      // SHOP MANUAL / AUTOMATIC STATUS
      // -----------------------------------------------

      if (body.shopStatus !== undefined) {
        if (
          typeof body.shopStatus !== 'string' ||
          !ALLOWED_SHOP_STATUSES.includes(
            body.shopStatus as typeof ALLOWED_SHOP_STATUSES[number]
          )
        ) {
          return res.status(400).json({
            success: false,
            message: 'Shop status must be auto, open or closed.',
          });
        }

        updates.shopStatus = body.shopStatus;
      }

      // -----------------------------------------------
      // WEEKLY SHOP TIMINGS
      // -----------------------------------------------

      if (body.shopTimings !== undefined) {
        const timings = validateShopTimings(
          body.shopTimings
        );

        if (!timings) {
          return res.status(400).json({
            success: false,
            message:
              'Invalid shop timings. Provide all seven days with valid opening and closing times.',
          });
        }

        updates.shopTimings = timings;
      }

      // -----------------------------------------------
      // RECEIPT SETTINGS
      // -----------------------------------------------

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
            message:
              'Invalid receipt settings. Check the supplied values.',
          });
        }

        updates.receiptSettings = sanitized;
      }

      // -----------------------------------------------
      // SAVE SETTINGS
      // -----------------------------------------------

      const settings = await Settings.findOneAndUpdate(
        {},
        {
          $set: updates,
        },
        {
          returnDocument: 'after',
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
      console.error(
        'Update restaurant settings error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to save restaurant settings.',
      });
    }
  }
);

export default router;
