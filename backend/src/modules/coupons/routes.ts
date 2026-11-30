
import {
  Router,
  Request,
  Response,
  NextFunction,
} from 'express';

import crypto from 'crypto';

import Coupon, {
  COUPON_TYPES,
  type CouponType,
} from '../../models/Coupon.js';

import CustomerSession from '../../models/CustomerSession.js';
import { requireAdmin } from '../../middleware/adminAuth.js';

const router = Router();

// =====================================================
// TYPES
// =====================================================

interface CustomerSessionData {
  sessionId: string;
  name: string;
  tableNumber: string;
  expiresAt: Date;
}

interface CustomerRequest extends Request {
  customerSession?: CustomerSessionData;
}

// =====================================================
// HELPERS
// =====================================================

function hashToken(token: string): string {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}

function isCouponType(
  value: string
): value is CouponType {
  return (
    COUPON_TYPES as readonly string[]
  ).includes(value);
}

function normalizeCode(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toUpperCase();
}

function parseDate(value: unknown): Date | null {
  if (
    typeof value !== 'string' &&
    typeof value !== 'number' &&
    !(value instanceof Date)
  ) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? null
    : date;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function generateRandomCode(prefix = 'FESTIVE'): string {
  const random = crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase();

  return `${prefix}-${random}`;
}

function getCouponDiscount(
  coupon: {
    discountType: CouponType;
    discountValue: number;
    maxDiscount?: number | null;
  },
  subtotal: number
): number {
  let discount = 0;

  if (coupon.discountType === 'percentage') {
    discount =
      subtotal * (coupon.discountValue / 100);

    if (
      coupon.maxDiscount !== null &&
      coupon.maxDiscount !== undefined
    ) {
      discount = Math.min(
        discount,
        coupon.maxDiscount
      );
    }
  } else {
    discount = coupon.discountValue;
  }

  return roundMoney(
    Math.min(discount, subtotal)
  );
}

function isCouponAvailable(
  coupon: {
    isActive: boolean;
    startsAt: Date;
    expiresAt: Date;
    usageLimit?: number | null;
    usedCount: number;
  },
  now = new Date()
): boolean {
  if (!coupon.isActive) return false;

  if (coupon.startsAt > now) return false;

  if (coupon.expiresAt <= now) return false;

  if (
    coupon.usageLimit !== null &&
    coupon.usageLimit !== undefined &&
    coupon.usedCount >= coupon.usageLimit
  ) {
    return false;
  }

  return true;
}

// =====================================================
// CUSTOMER SESSION MIDDLEWARE
// =====================================================

async function requireCustomerSession(
  req: CustomerRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Customer session required.',
      });
    }

    const token = authorization.slice(7);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Invalid session token.',
      });
    }

    const session = await CustomerSession.findOne({
      tokenHash: hashToken(token),
      expiresAt: {
        $gt: new Date(),
      },
    });

    if (!session) {
      return res.status(401).json({
        success: false,
        message:
          'Your session has expired. Please scan the table QR again.',
      });
    }

    req.customerSession = {
      sessionId: session.sessionId,
      name: session.name,
      tableNumber: session.tableNumber,
      expiresAt: session.expiresAt,
    };

    return next();
  } catch (error) {
    console.error(
      'Coupon customer session error:',
      error
    );

    return res.status(500).json({
      success: false,
      message: 'Unable to verify customer session.',
    });
  }
}

// =====================================================
// CUSTOMER: VALIDATE COUPON
// POST /api/coupons/validate
// =====================================================

router.post(
  '/validate',
  requireCustomerSession,
  async (req: CustomerRequest, res: Response) => {
    try {
      const code = normalizeCode(req.body.code);

      const subtotal = Number(req.body.subtotal);

      if (!code || code.length > 30) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid coupon code.',
        });
      }

      if (
        !Number.isFinite(subtotal) ||
        subtotal <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: 'Invalid order amount.',
        });
      }

      const coupon = await Coupon.findOne({
        code,
      });

      if (!coupon) {
        return res.status(404).json({
          success: false,
          message: 'This coupon code does not exist.',
        });
      }

      const now = new Date();

      if (!coupon.isActive) {
        return res.status(400).json({
          success: false,
          message: 'This coupon is currently disabled.',
        });
      }

      if (coupon.startsAt > now) {
        return res.status(400).json({
          success: false,
          message: 'This coupon is not active yet.',
        });
      }

      if (coupon.expiresAt <= now) {
        return res.status(400).json({
          success: false,
          message: 'This coupon has expired.',
        });
      }

      if (
        coupon.usageLimit !== null &&
        coupon.usageLimit !== undefined &&
        coupon.usedCount >= coupon.usageLimit
      ) {
        return res.status(400).json({
          success: false,
          message: 'This coupon usage limit has been reached.',
        });
      }

      if (subtotal < coupon.minOrderAmount) {
        return res.status(400).json({
          success: false,
          message: `Minimum order amount for this coupon is ₹${coupon.minOrderAmount}.`,
          minimumOrderAmount: coupon.minOrderAmount,
        });
      }

      const discount = getCouponDiscount(
        {
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          maxDiscount: coupon.maxDiscount,
        },
        subtotal
      );

      const total = roundMoney(
        Math.max(0, subtotal - discount)
      );

      return res.json({
        success: true,
        message: 'Coupon applied successfully.',

        coupon: {
          code: coupon.code,
          description: coupon.description,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          maxDiscount: coupon.maxDiscount,
          discountAmount: discount,
        },

        subtotal,
        total,
        discount,
      });
    } catch (error) {
      console.error(
        'Validate coupon error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to validate coupon.',
      });
    }
  }
);

// =====================================================
// ADMIN: GET ALL COUPONS
// GET /api/coupons/admin
// =====================================================

router.get(
  '/admin',
  requireAdmin,
  async (_req: Request, res: Response) => {
    try {
      const coupons = await Coupon.find()
        .sort({
          createdAt: -1,
        })
        .lean();

      return res.json({
        success: true,
        coupons,
      });
    } catch (error) {
      console.error(
        'Fetch coupons error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to fetch coupons.',
      });
    }
  }
);

// =====================================================
// ADMIN: GENERATE RANDOM COUPON CODE
// POST /api/coupons/admin/generate-code
// =====================================================

router.post(
  '/admin/generate-code',
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const rawPrefix = String(
        req.body.prefix || 'FESTIVE'
      )
        .trim()
        .toUpperCase();

      const prefix = rawPrefix
        .replace(/[^A-Z0-9-]/g, '')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 20);

      if (!prefix || prefix.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Enter a valid coupon prefix.',
        });
      }

      let code = '';
      let attempts = 0;

      do {
        code = generateRandomCode(prefix);
        attempts += 1;

        const existing = await Coupon.exists({
          code,
        });

        if (!existing) {
          break;
        }
      } while (attempts < 10);

      if (attempts >= 10) {
        return res.status(500).json({
          success: false,
          message: 'Unable to generate a unique coupon code.',
        });
      }

      return res.json({
        success: true,
        code,
      });
    } catch (error) {
      console.error(
        'Generate coupon code error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to generate coupon code.',
      });
    }
  }
);

// =====================================================
// ADMIN: CREATE COUPON
// POST /api/coupons/admin
// =====================================================

router.post(
  '/admin',
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const code = normalizeCode(req.body.code);

      const description = String(
        req.body.description || ''
      ).trim();

      const discountType = String(
        req.body.discountType || ''
      ).trim();

      const discountValue = Number(
        req.body.discountValue
      );

      const minOrderAmount = Number(
        req.body.minOrderAmount ?? 0
      );

      const maxDiscount =
        req.body.maxDiscount === '' ||
        req.body.maxDiscount === null ||
        req.body.maxDiscount === undefined
          ? null
          : Number(req.body.maxDiscount);

      const startsAt =
        req.body.startsAt === undefined ||
        req.body.startsAt === ''
          ? new Date()
          : parseDate(req.body.startsAt);

      const expiresAt = parseDate(
        req.body.expiresAt
      );

      const usageLimit =
        req.body.usageLimit === '' ||
        req.body.usageLimit === null ||
        req.body.usageLimit === undefined
          ? null
          : Number(req.body.usageLimit);

      const isActive =
        req.body.isActive === undefined
          ? true
          : req.body.isActive;

      if (
        !/^[A-Z0-9-]{3,30}$/.test(code)
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Coupon code must contain 3–30 letters, numbers or hyphens.',
        });
      }

      if (
        !isCouponType(discountType)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Invalid discount type.',
          allowedTypes: COUPON_TYPES,
        });
      }

      if (
        !Number.isFinite(discountValue) ||
        discountValue <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: 'Discount value must be greater than zero.',
        });
      }

      if (
        discountType === 'percentage' &&
        discountValue > 100
      ) {
        return res.status(400).json({
          success: false,
          message: 'Percentage discount cannot exceed 100%.',
        });
      }

      if (
        !Number.isFinite(minOrderAmount) ||
        minOrderAmount < 0
      ) {
        return res.status(400).json({
          success: false,
          message: 'Invalid minimum order amount.',
        });
      }

      if (
        discountType === 'percentage' &&
        maxDiscount !== null &&
        (!Number.isFinite(maxDiscount) || maxDiscount <= 0)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Maximum discount must be greater than zero.',
        });
      }

      if (
        discountType === 'flat' &&
        maxDiscount !== null
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Maximum discount is only available for percentage coupons.',
        });
      }

      if (
        !expiresAt ||
        !startsAt ||
        expiresAt <= startsAt
      ) {
        return res.status(400).json({
          success: false,
          message: 'Please provide valid coupon dates.',
        });
      }

      if (
        usageLimit !== null &&
        (
          !Number.isInteger(usageLimit) ||
          usageLimit < 1
        )
      ) {
        return res.status(400).json({
          success: false,
          message: 'Usage limit must be a positive whole number.',
        });
      }

      if (typeof isActive !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'Invalid coupon active status.',
        });
      }

      const existing = await Coupon.findOne({
        code,
      });

      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'This coupon code already exists.',
        });
      }

      const coupon = await Coupon.create({
        code,
        description,
        discountType,
        discountValue,
        minOrderAmount,
        maxDiscount,
        startsAt,
        expiresAt,
        usageLimit,
        isActive,
      });

      return res.status(201).json({
        success: true,
        message: 'Coupon created successfully.',
        coupon,
      });
    } catch (error) {
      console.error(
        'Create coupon error:',
        error
      );

      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 11000
      ) {
        return res.status(409).json({
          success: false,
          message: 'This coupon code already exists.',
        });
      }

      return res.status(400).json({
        success: false,
        message: 'Unable to create coupon.',
        error:
          error instanceof Error
            ? error.message
            : 'Unknown error',
      });
    }
  }
);

// =====================================================
// ADMIN: UPDATE COUPON
// PATCH /api/coupons/admin/:id
// =====================================================

router.patch(
  '/admin/:id',
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      if (!id || !/^[a-f\d]{24}$/i.test(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid coupon ID.',
        });
      }

      const coupon = await Coupon.findById(id);

      if (!coupon) {
        return res.status(404).json({
          success: false,
          message: 'Coupon not found.',
        });
      }

      const body = req.body;

      if (body.code !== undefined) {
        const code = normalizeCode(body.code);

        if (!/^[A-Z0-9-]{3,30}$/.test(code)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid coupon code.',
          });
        }

        const duplicate = await Coupon.findOne({
          code,
          _id: {
            $ne: coupon._id,
          },
        });

        if (duplicate) {
          return res.status(409).json({
            success: false,
            message: 'This coupon code already exists.',
          });
        }

        coupon.code = code;
      }

      if (body.description !== undefined) {
        if (
          typeof body.description !== 'string' ||
          body.description.length > 200
        ) {
          return res.status(400).json({
            success: false,
            message: 'Invalid coupon description.',
          });
        }

        coupon.description = body.description.trim();
      }

      if (body.discountType !== undefined) {
        if (
          typeof body.discountType !== 'string' ||
          !isCouponType(body.discountType)
        ) {
          return res.status(400).json({
            success: false,
            message: 'Invalid discount type.',
          });
        }

        coupon.discountType = body.discountType;
      }

      if (body.discountValue !== undefined) {
        const value = Number(body.discountValue);

        if (
          !Number.isFinite(value) ||
          value <= 0 ||
          (
            coupon.discountType === 'percentage' &&
            value > 100
          )
        ) {
          return res.status(400).json({
            success: false,
            message: 'Invalid discount value.',
          });
        }

        coupon.discountValue = value;
      }

      if (body.minOrderAmount !== undefined) {
        const value = Number(body.minOrderAmount);

        if (!Number.isFinite(value) || value < 0) {
          return res.status(400).json({
            success: false,
            message: 'Invalid minimum order amount.',
          });
        }

        coupon.minOrderAmount = value;
      }

      if (body.maxDiscount !== undefined) {
        const value =
          body.maxDiscount === null ||
          body.maxDiscount === ''
            ? null
            : Number(body.maxDiscount);

        if (
          value !== null &&
          (!Number.isFinite(value) || value <= 0)
        ) {
          return res.status(400).json({
            success: false,
            message: 'Invalid maximum discount.',
          });
        }

        coupon.maxDiscount =
          coupon.discountType === 'percentage'
            ? value
            : null;
      }

      if (coupon.discountType === 'flat') {
        coupon.maxDiscount = null;
      }

      if (body.startsAt !== undefined) {
        const date = parseDate(body.startsAt);

        if (!date) {
          return res.status(400).json({
            success: false,
            message: 'Invalid coupon start date.',
          });
        }

        coupon.startsAt = date;
      }

      if (body.expiresAt !== undefined) {
        const date = parseDate(body.expiresAt);

        if (!date) {
          return res.status(400).json({
            success: false,
            message: 'Invalid coupon expiry date.',
          });
        }

        coupon.expiresAt = date;
      }

      if (body.usageLimit !== undefined) {
        const value =
          body.usageLimit === null ||
          body.usageLimit === ''
            ? null
            : Number(body.usageLimit);

        if (
          value !== null &&
          (
            !Number.isInteger(value) ||
            value < 1 ||
            value < coupon.usedCount
          )
        ) {
          return res.status(400).json({
            success: false,
            message:
              'Usage limit must be a positive whole number and cannot be lower than existing uses.',
          });
        }

        coupon.usageLimit = value;
      }

      if (body.isActive !== undefined) {
        if (typeof body.isActive !== 'boolean') {
          return res.status(400).json({
            success: false,
            message: 'Invalid coupon active status.',
          });
        }

        coupon.isActive = body.isActive;
      }

      await coupon.save();

      return res.json({
        success: true,
        message: 'Coupon updated successfully.',
        coupon,
      });
    } catch (error) {
      console.error(
        'Update coupon error:',
        error
      );

      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 11000
      ) {
        return res.status(409).json({
          success: false,
          message: 'This coupon code already exists.',
        });
      }

      return res.status(400).json({
        success: false,
        message: 'Unable to update coupon.',
        error:
          error instanceof Error
            ? error.message
            : 'Unknown error',
      });
    }
  }
);

// =====================================================
// ADMIN: DELETE COUPON
// DELETE /api/coupons/admin/:id
// =====================================================

router.delete(
  '/admin/:id',
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      if (!id || !/^[a-f\d]{24}$/i.test(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid coupon ID.',
        });
      }

      const coupon = await Coupon.findById(id);

      if (!coupon) {
        return res.status(404).json({
          success: false,
          message: 'Coupon not found.',
        });
      }

      await coupon.deleteOne();

      return res.json({
        success: true,
        message: 'Coupon deleted successfully.',
      });
    } catch (error) {
      console.error(
        'Delete coupon error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to delete coupon.',
      });
    }
  }
);

export default router;
