
import { Router, Request, Response } from 'express';
import Order from '../../models/Order.js';

const router = Router();

router.get('/summary', async (_req: Request, res: Response) => {
  try {
    const orders = await Order.find().lean();

    // Only successfully paid orders count as revenue.
    const paidOrders = orders.filter(
      (order) => order.paymentStatus === 'paid'
    );

    const revenue = paidOrders.reduce(
      (sum, order) => sum + (Number(order.total) || 0),
      0
    );

    return res.json({
      success: true,
      orderCount: paidOrders.length,
      revenue,
    });
  } catch (error) {
    console.error('Reports summary error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to generate reports.',
    });
  }
});

export default router;
