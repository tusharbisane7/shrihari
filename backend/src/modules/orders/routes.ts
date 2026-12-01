
import {
  Router,
  Request,
  Response,
  NextFunction,
} from 'express';

import mongoose from 'mongoose';
import crypto from 'crypto';

import Order, {
  COOKING_PREFERENCES,
  PAYMENT_STATUSES,
  type CookingPreference,
  type PaymentStatus,
} from '../../models/Order.js';

import MenuItem from '../../models/MenuItem.js';

import Coupon, {
  type CouponType,
} from '../../models/Coupon.js';

import CustomerSession from '../../models/CustomerSession.js';
import { requireAdmin } from '../../middleware/adminAuth.js';

const router = Router();

const SESSION_DURATION = 5 * 60 * 60 * 1000;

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

interface CalculatedOrderItem {
  menuItem: mongoose.Types.ObjectId;
  name: string;
  size: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  image: string;
  prepMinutes: number;
}

interface CouponSnapshot {
  code: string;
  discountType: CouponType;
  discountValue: number;
  discountAmount: number;
}

// =====================================================
// HELPERS
// =====================================================

function roundMoney(value: number): number {
  return Math.round(
    (value + Number.EPSILON) * 100
  ) / 100;
}

function getRouteParam(
  value: string | string[] | undefined
): string {
  return Array.isArray(value)
    ? value[0] ?? ''
    : value ?? '';
}

function isPaymentStatus(
  value: string
): value is PaymentStatus {
  return (
    PAYMENT_STATUSES as readonly string[]
  ).includes(value);
}

function hashToken(token: string): string {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}

function isCookingPreference(
  value: string
): value is CookingPreference {
  return (
    COOKING_PREFERENCES as readonly string[]
  ).includes(value);
}

function validateCookingPreferences(
  input: unknown
): CookingPreference[] | null {
  if (input === undefined || input === null) {
    return [];
  }

  if (!Array.isArray(input)) {
    return null;
  }

  if (input.length > COOKING_PREFERENCES.length) {
    return null;
  }

  const preferences: CookingPreference[] = [];

  for (const value of input) {
    if (
      typeof value !== 'string' ||
      !isCookingPreference(value) ||
      preferences.includes(value)
    ) {
      return null;
    }

    preferences.push(value);
  }

  return preferences;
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

async function findOrder(identifier: string) {
  if (mongoose.isValidObjectId(identifier)) {
    const order = await Order.findById(identifier);

    if (order) return order;
  }

  return Order.findOne({
    orderNumber: identifier,
  });
}

// =====================================================
// MENU PRICE CALCULATION
// Prices are always read from MongoDB.
// =====================================================

function calculateMenuItemPrice(
  item: any,
  size: string
): {
  basePrice: number;
  finalPrice: number;
  discount: number;
} {
  let basePrice: number;

  if (size === 'half') {
    if (
      item.halfPrice === null ||
      item.halfPrice === undefined
    ) {
      throw new Error(
        `${item.name} is not available in half portion.`
      );
    }

    basePrice = Number(item.halfPrice);
  } else if (size === 'full') {
    basePrice = Number(item.fullPrice);
  } else {
    throw new Error(
      `Invalid portion size for ${item.name}.`
    );
  }

  if (
    !Number.isFinite(basePrice) ||
    basePrice < 0
  ) {
    throw new Error(
      `Invalid price configured for ${item.name}.`
    );
  }

  let discount = 0;

  const discountValue = Number(
    item.discountValue ?? 0
  );

  const legacyDiscount = Number(
    item.discount ?? 0
  );

  if (discountValue > 0) {
    if (item.discountType === 'percentage') {
      if (discountValue > 100) {
        throw new Error(
          `Invalid percentage discount for ${item.name}.`
        );
      }

      discount =
        basePrice * (discountValue / 100);
    } else if (item.discountType === 'flat') {
      discount = discountValue;
    }
  } else if (legacyDiscount > 0) {
    discount =
      basePrice * (legacyDiscount / 100);
  }

  discount = roundMoney(
    Math.min(discount, basePrice)
  );

  const finalPrice = roundMoney(
    Math.max(0, basePrice - discount)
  );

  return {
    basePrice: roundMoney(basePrice),
    finalPrice,
    discount,
  };
}

// =====================================================
// CALCULATE ORDER ITEMS FROM DATABASE
// =====================================================

async function calculateOrderItems(
  input: unknown
): Promise<{
  items: CalculatedOrderItem[];
  subtotal: number;
  discountedSubtotal: number;
  itemDiscount: number;
  estimatedMinutes: number;
}> {
  if (
    !Array.isArray(input) ||
    input.length === 0
  ) {
    throw new Error('Your cart is empty.');
  }

  if (input.length > 50) {
    throw new Error(
      'Too many items in one order.'
    );
  }

  const calculatedItems: CalculatedOrderItem[] = [];

  let subtotal = 0;
  let discountedSubtotal = 0;
  let estimatedMinutes = 0;

  for (const line of input) {
    if (!line || typeof line !== 'object') {
      throw new Error('Invalid cart item.');
    }

    const rawId =
      line.menuItem ??
      line._id ??
      line.id;

    const menuItemId = String(rawId ?? '');

    if (!mongoose.isValidObjectId(menuItemId)) {
      throw new Error(
        'Invalid menu item. Please refresh your cart.'
      );
    }

    const size = String(
      line.size || 'full'
    ).trim().toLowerCase();

    if (
      size !== 'half' &&
      size !== 'full'
    ) {
      throw new Error('Invalid portion size.');
    }

    const quantity = Number(
      line.quantity ?? line.qty
    );

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99
    ) {
      throw new Error(
        'Each item quantity must be between 1 and 99.'
      );
    }

    const menuItem = await MenuItem.findById(
      menuItemId
    ).lean();

    if (!menuItem) {
      throw new Error(
        'One of your selected dishes no longer exists.'
      );
    }

    if (!menuItem.available) {
      throw new Error(
        `${menuItem.name} is currently unavailable.`
      );
    }

    const price = calculateMenuItemPrice(
      menuItem,
      size
    );

    const lineSubtotal = roundMoney(
      price.basePrice * quantity
    );

    const lineDiscountedTotal = roundMoney(
      price.finalPrice * quantity
    );

    const lineDiscount = roundMoney(
      lineSubtotal - lineDiscountedTotal
    );

    subtotal = roundMoney(
      subtotal + lineSubtotal
    );

    discountedSubtotal = roundMoney(
      discountedSubtotal + lineDiscountedTotal
    );

    estimatedMinutes = Math.max(
      estimatedMinutes,
      Number(menuItem.prepMinutes || 10)
    );

    calculatedItems.push({
      menuItem: new mongoose.Types.ObjectId(
        menuItem._id.toString()
      ),

      name: menuItem.name,
      size,
      quantity,

      unitPrice: price.finalPrice,
      discount: price.discount,
      image: menuItem.image || '',

      prepMinutes: Number(
        menuItem.prepMinutes || 10
      ),
    });
  }

  return {
    items: calculatedItems,
    subtotal: roundMoney(subtotal),
    discountedSubtotal: roundMoney(
      discountedSubtotal
    ),
    itemDiscount: roundMoney(
      subtotal - discountedSubtotal
    ),
    estimatedMinutes,
  };
}

// =====================================================
// SOCKET.IO
// =====================================================

function emitOrderUpdate(
  req: Request,
  order: InstanceType<typeof Order>
) {
  const io = req.app.get('io');

  io?.to(`order:${order._id}`).emit(
    'order-status',
    order
  );

  io?.to(`order:${order.orderNumber}`).emit(
    'order-status',
    order
  );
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
      'Customer session verification error:',
      error
    );

    return res.status(500).json({
      success: false,
      message: 'Unable to verify customer session.',
    });
  }
}

// =====================================================
// CREATE CUSTOMER SESSION
// POST /api/orders/session
// =====================================================

router.post(
  '/session',
  async (req: Request, res: Response) => {
    try {
      const name = String(
        req.body.name || ''
      ).trim();

      const tableNumber = String(
        req.body.table || ''
      ).trim();

      if (
        !name ||
        !tableNumber ||
        name.length > 40 ||
        tableNumber.length > 20
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Valid customer name and table number are required.',
        });
      }

      const token = crypto
        .randomBytes(32)
        .toString('hex');

      const sessionId = crypto.randomUUID();

      const startedAt = new Date();

      const expiresAt = new Date(
        startedAt.getTime() + SESSION_DURATION
      );

      await CustomerSession.create({
        sessionId,
        tokenHash: hashToken(token),

        name,
        tableNumber,

        startedAt,
        expiresAt,

        status: 'active',
        orderCount: 0,
        totalAmount: 0,
        orderedAt: null,
      });

      return res.status(201).json({
        success: true,

        session: {
          sessionId,
          name,
          table: tableNumber,
          startedAt: startedAt.getTime(),
          expiresAt: expiresAt.getTime(),
          status: 'active',
          orderCount: 0,
          totalAmount: 0,
          orderedAt: null,
        },

        token,
      });
    } catch (error) {
      console.error(
        'Create customer session error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to create customer session.',
      });
    }
  }
);

// =====================================================
// GET CURRENT CUSTOMER ORDERS
// GET /api/orders/mine
// =====================================================

router.get(
  '/mine',
  requireCustomerSession,
  async (
    req: CustomerRequest,
    res: Response
  ) => {
    try {
      const orders = await Order.find({
        sessionId: req.customerSession!.sessionId,
      }).sort({
        createdAt: -1,
      });

      return res.json(orders);
    } catch (error) {
      console.error(
        'Fetch customer history error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to fetch your orders.',
      });
    }
  }
);

// =====================================================
// GET ONE CUSTOMER ORDER
// GET /api/orders/mine/:identifier
// =====================================================

router.get(
  '/mine/:identifier',
  requireCustomerSession,
  async (
    req: CustomerRequest,
    res: Response
  ) => {
    try {
      const identifier = getRouteParam(
        req.params.identifier
      );

      if (!identifier) {
        return res.status(400).json({
          success: false,
          message: 'Order identifier is required.',
        });
      }

      const conditions: Record<string, unknown>[] = [
        {
          orderNumber: identifier,
        },
      ];

      if (mongoose.isValidObjectId(identifier)) {
        conditions.push({
          _id: identifier,
        });
      }

      const order = await Order.findOne({
        sessionId: req.customerSession!.sessionId,
        $or: conditions,
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: 'Order not found.',
        });
      }

      return res.json({
        success: true,
        order,
      });
    } catch (error) {
      console.error(
        'Fetch customer order error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to fetch order.',
      });
    }
  }
);

// =====================================================
// CREATE CUSTOMER ORDER
// POST /api/orders
// =====================================================

router.post(
  '/',
  requireCustomerSession,
  async (
    req: CustomerRequest,
    res: Response
  ) => {
    let reservedCouponId: mongoose.Types.ObjectId | null = null;

    try {
      const session = req.customerSession!;

      // -----------------------------------------------
      // Validate UTR
      // -----------------------------------------------

      const utr = String(
        req.body.utr || ''
      ).trim();

      if (
        utr.length < 6 ||
        utr.length > 50
      ) {
        return res.status(400).json({
          success: false,
          message:
            'A valid payment reference number is required.',
        });
      }

      // -----------------------------------------------
      // Validate cooking preferences
      // -----------------------------------------------

      const cookingPreferences =
        validateCookingPreferences(
          req.body.cookingPreferences
        );

      if (!cookingPreferences) {
        return res.status(400).json({
          success: false,
          message: 'Invalid cooking preferences.',
          allowedPreferences: COOKING_PREFERENCES,
        });
      }

      // -----------------------------------------------
      // Validate cooking instructions
      // -----------------------------------------------

      const cookingInstructions =
        typeof req.body.cookingInstructions === 'string'
          ? req.body.cookingInstructions.trim()
          : '';

      if (cookingInstructions.length > 500) {
        return res.status(400).json({
          success: false,
          message:
            'Cooking instructions cannot exceed 500 characters.',
        });
      }

      // -----------------------------------------------
      // Calculate actual prices using MongoDB
      // -----------------------------------------------

      const calculated = await calculateOrderItems(
        req.body.items
      );

      const {
        items,
        subtotal,
        discountedSubtotal,
        itemDiscount,
        estimatedMinutes,
      } = calculated;

      // -----------------------------------------------
      // Validate and calculate coupon
      // -----------------------------------------------

      const couponCode = String(
        req.body.couponCode || ''
      )
        .trim()
        .toUpperCase();

      let couponSnapshot: CouponSnapshot | null = null;
      let couponDiscount = 0;

      if (couponCode) {
        if (couponCode.length > 30) {
          return res.status(400).json({
            success: false,
            message: 'Invalid coupon code.',
          });
        }

        const now = new Date();

        const coupon = await Coupon.findOne({
          code: couponCode,
        });

        if (!coupon) {
          return res.status(404).json({
            success: false,
            message: 'This coupon code does not exist.',
          });
        }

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
            message:
              'This coupon usage limit has been reached.',
          });
        }

        if (
          discountedSubtotal < coupon.minOrderAmount
        ) {
          return res.status(400).json({
            success: false,
            message:
              `Minimum order amount for this coupon is ₹${coupon.minOrderAmount}.`,
            minimumOrderAmount: coupon.minOrderAmount,
          });
        }

        couponDiscount = getCouponDiscount(
          {
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            maxDiscount: coupon.maxDiscount,
          },
          discountedSubtotal
        );

        if (couponDiscount <= 0) {
          return res.status(400).json({
            success: false,
            message:
              'This coupon does not provide a valid discount.',
          });
        }

        // Atomically reserve coupon usage.

        const reservedCoupon = await Coupon.findOneAndUpdate(
          {
            _id: coupon._id,
            code: couponCode,
            isActive: true,
            startsAt: {
              $lte: now,
            },
            expiresAt: {
              $gt: now,
            },
            $or: [
              {
                usageLimit: null,
              },
              {
                $expr: {
                  $lt: [
                    '$usedCount',
                    '$usageLimit',
                  ],
                },
              },
            ],
          },
          {
            $inc: {
              usedCount: 1,
            },
          },
          {
            new: true,
          }
        );

        if (!reservedCoupon) {
          return res.status(400).json({
            success: false,
            message:
              'This coupon is no longer available. Please try another coupon.',
          });
        }

        reservedCouponId = reservedCoupon._id;

        couponSnapshot = {
          code: reservedCoupon.code,
          discountType: reservedCoupon.discountType,
          discountValue: reservedCoupon.discountValue,
          discountAmount: couponDiscount,
        };
      }

      // -----------------------------------------------
      // Final backend-calculated total
      // -----------------------------------------------

      const total = roundMoney(
        Math.max(
          0,
          discountedSubtotal - couponDiscount
        )
      );

      if (total <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid final order amount.',
        });
      }

      // -----------------------------------------------
      // Generate unique order number
      // -----------------------------------------------

      const orderNumber = `QD-${Date.now()
        .toString()
        .slice(-7)}-${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;

      // -----------------------------------------------
      // Create order
      // -----------------------------------------------

      const order = await Order.create({
        customerName: session.name,
        tableNumber: session.tableNumber,
        sessionId: session.sessionId,
        sessionExpiresAt: session.expiresAt,

        items,

        cookingPreferences,
        cookingInstructions,

        subtotal,
        itemDiscount,

        coupon: couponSnapshot,
        couponDiscount,

        total,

        utr,

        orderNumber,

        status: 'Payment verification',
        paymentStatus: 'verification',

        estimatedMinutes,

        estimatedReadyAt: new Date(
          Date.now() + estimatedMinutes * 60 * 1000
        ),

        statusHistory: [
          {
            status: 'Payment verification',
            at: new Date(),
            note:
              'Order submitted. Payment reference is awaiting verification.',
          },
        ],
      });

      // -----------------------------------------------
      // ORDER CREATED SUCCESSFULLY
      // Update customer session statistics.
      //
      // Session becomes "ordered" immediately after
      // successful order creation. Payment verification
      // does not affect the session status.
      // -----------------------------------------------

      reservedCouponId = null;

      try {
        await CustomerSession.updateOne(
          {
            sessionId: session.sessionId,
            expiresAt: {
              $gt: new Date(),
            },
          },
          {
            $set: {
              status: 'ordered',
            },
            $inc: {
              orderCount: 1,
              totalAmount: total,
            },
          }
        );

        // Preserve the first successful order time.
        await CustomerSession.updateOne(
          {
            sessionId: session.sessionId,
            orderedAt: null,
          },
          {
            $set: {
              orderedAt: new Date(),
            },
          }
        );
      } catch (sessionUpdateError) {
        // The order already exists. Do not return a
        // failed order response because a statistics
        // update failed.
        console.error(
          'Customer session statistics update error:',
          sessionUpdateError
        );
      }

      emitOrderUpdate(req, order);

      return res.status(201).json({
        success: true,
        message:
          'Order submitted successfully. Payment is awaiting verification.',

        order,

        priceBreakdown: {
          subtotal,
          itemDiscount,
          discountedSubtotal,
          couponDiscount,
          total,
        },
      });
    } catch (error) {
      console.error(
        'Create order error:',
        error
      );

      // Roll back reserved coupon usage if order
      // creation failed.

      if (reservedCouponId) {
        try {
          await Coupon.updateOne(
            {
              _id: reservedCouponId,
              usedCount: {
                $gt: 0,
              },
            },
            {
              $inc: {
                usedCount: -1,
              },
            }
          );
        } catch (rollbackError) {
          console.error(
            'Coupon usage rollback error:',
            rollbackError
          );
        }
      }

      const message =
        error instanceof Error
          ? error.message
          : 'Unable to create order.';

      const isValidationError =
        error instanceof Error &&
        (
          error.name === 'ValidationError' ||
          error.name === 'CastError'
        );

      return res.status(
        isValidationError ? 400 : 500
      ).json({
        success: false,
        message,
      });
    }
  }
);

// =====================================================
// ADMIN: GET ALL CUSTOMER SESSIONS
// GET /api/orders/sessions/admin
//
// Expired status is calculated from expiresAt.
// Sessions are never deleted automatically.
// Order totals are calculated from actual orders.
// =====================================================

router.get(
  '/sessions/admin',
  requireAdmin,
  async (_req: Request, res: Response) => {
    try {
      const now = new Date();

      const sessions = await CustomerSession.find()
        .select(
          [
            'sessionId',
            'name',
            'tableNumber',
            'startedAt',
            'expiresAt',
            'status',
            'orderCount',
            'totalAmount',
            'orderedAt',
            'createdAt',
          ].join(' ')
        )
        .sort({
          startedAt: -1,
        })
        .lean();

      const sessionIds = sessions.map(
        (session) => session.sessionId
      );

      // Calculate actual order statistics.
      // This also supports older orders and sessions.

      const orderStatistics = sessionIds.length
        ? await Order.aggregate([
            {
              $match: {
                sessionId: {
                  $in: sessionIds,
                },
              },
            },
            {
              $group: {
                _id: '$sessionId',

                orderCount: {
                  $sum: 1,
                },

                totalAmount: {
                  $sum: '$total',
                },

                firstOrderAt: {
                  $min: '$createdAt',
                },
              },
            },
          ])
        : [];

      const statisticsMap = new Map(
        orderStatistics.map((item) => [
          item._id,
          item,
        ])
      );

      const result = sessions.map((session) => {
        const statistics = statisticsMap.get(
          session.sessionId
        );

        const isExpired =
          new Date(session.expiresAt).getTime() <=
          now.getTime();

        const actualOrderCount =
          statistics?.orderCount ?? 0;

        const actualTotalAmount = roundMoney(
          statistics?.totalAmount ?? 0
        );

        // Expiry always takes priority over
        // active or ordered status.

        const status = isExpired
          ? 'expired'
          : actualOrderCount > 0
            ? 'ordered'
            : 'active';

        return {
          ...session,

          status,

          orderCount: actualOrderCount,
          totalAmount: actualTotalAmount,

          orderedAt:
            session.orderedAt ??
            statistics?.firstOrderAt ??
            null,

          isExpired,
        };
      });

      const summary = {
        total: result.length,

        active: result.filter(
          (session) => session.status === 'active'
        ).length,

        ordered: result.filter(
          (session) => session.status === 'ordered'
        ).length,

        expired: result.filter(
          (session) => session.status === 'expired'
        ).length,

        totalOrders: result.reduce(
          (sum, session) => sum + session.orderCount,
          0
        ),

        totalRevenue: roundMoney(
          result.reduce(
            (sum, session) => sum + session.totalAmount,
            0
          )
        ),
      };

      return res.json({
        success: true,
        sessions: result,
        summary,
      });
    } catch (error) {
      console.error(
        'Fetch customer sessions error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to fetch customer sessions.',
      });
    }
  }
);

// =====================================================
// ADMIN: GET ALL ORDERS
// GET /api/orders
// =====================================================

router.get(
  '/',
  requireAdmin,
  async (_req: Request, res: Response) => {
    try {
      const orders = await Order.find().sort({
        createdAt: -1,
      });

      return res.json(orders);
    } catch (error) {
      console.error(
        'Fetch all orders error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to fetch orders.',
      });
    }
  }
);

// =====================================================
// ADMIN: UPDATE ORDER STATUS
// PATCH /api/orders/:identifier/status
// =====================================================

router.patch(
  '/:identifier/status',
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const { status, note } = req.body;

      if (
        !status ||
        typeof status !== 'string' ||
        !status.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: 'Valid order status is required.',
        });
      }

      const identifier = getRouteParam(
        req.params.identifier
      );

      if (!identifier) {
        return res.status(400).json({
          success: false,
          message: 'Order identifier is required.',
        });
      }

      const order = await findOrder(identifier);

      if (!order) {
        return res.status(404).json({
          success: false,
          message: 'Order not found.',
        });
      }

      order.status = status.trim();

      order.statusHistory.push({
        status: status.trim(),
        at: new Date(),
        note:
          typeof note === 'string'
            ? note.trim().slice(0, 300)
            : '',
      } as any);

      await order.save();

      emitOrderUpdate(req, order);

      return res.json({
        success: true,
        message: 'Order status updated successfully.',
        order,
      });
    } catch (error) {
      console.error(
        'Update order status error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to update order status.',
      });
    }
  }
);

// =====================================================
// ADMIN: UPDATE PAYMENT STATUS
// PATCH /api/orders/:identifier/payment
// =====================================================

router.patch(
  '/:identifier/payment',
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const rawPaymentStatus =
        req.body.paymentStatus;

      if (
        typeof rawPaymentStatus !== 'string' ||
        !rawPaymentStatus.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: 'Payment status is required.',
        });
      }

      const paymentStatus =
        rawPaymentStatus.trim().toLowerCase();

      if (!isPaymentStatus(paymentStatus)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid payment status.',
          allowedStatuses: PAYMENT_STATUSES,
          receivedStatus: rawPaymentStatus,
        });
      }

      const identifier = getRouteParam(
        req.params.identifier
      );

      if (!identifier) {
        return res.status(400).json({
          success: false,
          message: 'Order identifier is required.',
        });
      }

      const order = await findOrder(identifier);

      if (!order) {
        return res.status(404).json({
          success: false,
          message: 'Order not found.',
        });
      }

      order.paymentStatus = paymentStatus;

      await order.save();

      emitOrderUpdate(req, order);

      return res.json({
        success: true,
        message: 'Payment status updated successfully.',
        order,
      });
    } catch (error) {
      console.error(
        'Payment update error:',
        error
      );

      return res.status(500).json({
        success: false,
        message: 'Unable to update payment status.',
      });
    }
  }
);

export default router;
