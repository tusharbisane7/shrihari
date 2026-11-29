
import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { requireAdmin } from '../../middleware/adminAuth.js';

const router = Router();

function getJwtSecret() {
  const secret = process.env.ADMIN_JWT_SECRET;

  if (!secret) {
    throw new Error('ADMIN_JWT_SECRET is missing');
  }

  return secret;
}

// POST /api/admin-auth/login
router.post('/login', (req: Request, res: Response) => {
  try {
    const { password } = req.body;

    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPassword || !process.env.ADMIN_JWT_SECRET) {
      console.error('Admin authentication environment variables are missing');

      return res.status(500).json({
        success: false,
        message: 'Admin authentication is not configured',
      });
    }

    if (
      typeof password !== 'string' ||
      password.length === 0 ||
      password !== adminPassword
    ) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect password',
      });
    }

    const token = jwt.sign(
      { role: 'admin' },
      getJwtSecret(),
      { expiresIn: '8h' }
    );

    return res.status(200).json({
      success: true,
      token,
      expiresIn: 8 * 60 * 60,
      message: 'Admin login successful',
    });
  } catch (error) {
    console.error('Admin login error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to login',
    });
  }
});

// GET /api/admin-auth/verify
router.get('/verify', requireAdmin, (_req: Request, res: Response) => {
  return res.status(200).json({
    success: true,
    authenticated: true,
  });
});

export default router;
