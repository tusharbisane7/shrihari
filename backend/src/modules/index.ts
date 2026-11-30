
import { Router } from 'express';

import adminAuthRouter from './admin-auth/routes.js';
import menuRouter from './menu/routes.js';
import orderRouter from './orders/routes.js';
import tableRouter from './tables/routes.js';
import settingsRouter from './settings/routes.js';
import reportRouter from './reports/routes.js';
import couponRoutes from './coupons/routes.js';

export const apiRouter = Router();

// =====================================================
// ADMIN AUTHENTICATION
// =====================================================

apiRouter.use('/admin-auth', adminAuthRouter);

// =====================================================
// APPLICATION ROUTES
// =====================================================

apiRouter.use('/menu', menuRouter);
apiRouter.use('/orders', orderRouter);
apiRouter.use('/tables', tableRouter);
apiRouter.use('/settings', settingsRouter);
apiRouter.use('/reports', reportRouter);
apiRouter.use('/coupons', couponRoutes);
