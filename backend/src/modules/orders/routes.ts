
import {
  Router,
  Request,
  Response,
  NextFunction,
} from 'express';

import mongoose from 'mongoose';
import crypto from 'crypto';

import Order from '../../models/Order.js';
import CustomerSession from '../../models/CustomerSession.js';
import { requireAdmin } from '../../middleware/adminAuth.js';

const router = Router();

const SESSION_DURATION = 5 * 60 * 60 * 1000;

const PAYMENT_STATUSES = [
  'pending',
  'verification',
  'received',
  'paid',
  'failed',
  'refunded',
] as const;

type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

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

// Normalize Express route parameters.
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

// Hash customer session token before database lookup.
function hashToken(token: string) {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}

// Find order using MongoDB ID or order number.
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
// PUBLIC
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
        name.length > 40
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

      const expiresAt = new Date(
        Date.now() + SESSION_DURATION
      );

      await CustomerSession.create({
        sessionId,
        tokenHash: hashToken(token),
        name,
        tableNumber,
        expiresAt,
      });

      return res.status(201).json({
        success: true,
        session: {
          sessionId,
          name,
          table: tableNumber,
          expiresAt: expiresAt.getTime(),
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
// CUSTOMER SESSION REQUIRED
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
// CUSTOMER SESSION REQUIRED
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
// CUSTOMER SESSION REQUIRED
// POST /api/orders
// =====================================================

router.post(
  '/',
  requireCustomerSession,
  async (
    req: CustomerRequest,
    res: Response
  ) => {
    try {
      const session = req.customerSession!;

      if (
        !Array.isArray(req.body.items) ||
        req.body.items.length === 0
      ) {
        return res.status(400).json({
          success: false,
          message: 'Your cart is empty.',
        });
      }

      const utr = String(
        req.body.utr || ''
      ).trim();

      if (utr.length < 6) {
        return res.status(400).json({
          success: false,
          message:
            'A valid payment reference number is required.',
        });
      }

      const order = await Order.create({
        customerName: session.name,
        tableNumber: session.tableNumber,
        sessionId: session.sessionId,
        sessionExpiresAt: session.expiresAt,

        items: req.body.items,

        subtotal: req.body.subtotal,
        total: req.body.total,

        utr,

        orderNumber: `QD-${Date.now()
          .toString()
          .slice(-7)}`,

        status: 'Confirmed',
        paymentStatus: 'received',

        statusHistory: [
          {
            status: 'Confirmed',
            at: new Date(),
            note: 'Order confirmed successfully.',
          },
        ],
      });

      const io = req.app.get('io');

      io?.to(`order:${order._id}`).emit(
        'order-status',
        order
      );

      io?.to(`order:${order.orderNumber}`).emit(
        'order-status',
        order
      );

      return res.status(201).json({
        success: true,
        message: 'Order confirmed successfully.',
        order,
      });
    } catch (error) {
      console.error(
        'Create order error:',
        error
      );

      return res.status(400).json({
        success: false,
        message: 'Unable to create order.',
        error:
          error instanceof Error
            ? error.message
            : 'Unknown error',
      });
    }
  }
);

// =====================================================
// ADMIN: GET ALL ORDERS
// ADMIN TOKEN REQUIRED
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
// ADMIN TOKEN REQUIRED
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
        typeof status !== 'string'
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
            ? note
            : '',
      } as any);

      await order.save();

      const io = req.app.get('io');

      io?.to(`order:${order._id}`).emit(
        'order-status',
        order
      );

      io?.to(`order:${order.orderNumber}`).emit(
        'order-status',
        order
      );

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
        error:
          error instanceof Error
            ? error.message
            : 'Unknown error',
      });
    }
  }
);

// =====================================================
// ADMIN: UPDATE PAYMENT STATUS
// ADMIN TOKEN REQUIRED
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

      const io = req.app.get('io');

      io?.to(`order:${order._id}`).emit(
        'order-status',
        order
      );

      io?.to(`order:${order.orderNumber}`).emit(
        'order-status',
        order
      );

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
        error:
          error instanceof Error
            ? error.message
            : 'Unknown error',
      });
    }
  }
);

export default router;
