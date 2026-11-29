
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const getJwtSecret = () => {
  const secret = process.env.ADMIN_JWT_SECRET;

  if (!secret) {
    throw new Error('ADMIN_JWT_SECRET is missing');
  }

  return secret;
};

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = req.header('X-Admin-Token');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Admin authentication required',
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());

    if (
      typeof decoded === 'string' ||
      decoded.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Invalid admin token',
      });
    }

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Admin session expired. Please login again.',
    });
  }
}
