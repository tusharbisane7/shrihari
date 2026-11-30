import type { Request, Response, NextFunction } from 'express';
import Settings from '../models/Settings.js';

const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export async function requireShopOpen(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const settings = await Settings.findOne().lean();

    if (!settings) {
      return res.status(503).json({
        success: false,
        message: 'Restaurant availability is currently unavailable.',
      });
    }

    const status = settings.shopStatus || 'auto';

    if (status === 'closed') {
      return res.status(423).json({
        success: false,
        shopClosed: true,
        message: 'Our restaurant is currently closed. Please check our timings.',
      });
    }

    if (status === 'open') {
      return next();
    }

    const parts = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());

    const weekday = parts.find((part) => part.type === 'weekday')?.value;
    const hour = Number(parts.find((part) => part.type === 'hour')?.value);
    const minute = Number(parts.find((part) => part.type === 'minute')?.value);

    const day = DAYS.indexOf(weekday || '');
    const currentMinutes = hour * 60 + minute;

    const todayTiming = settings.shopTimings?.find(
      (timing) => timing.day === day
    );

    if (!todayTiming?.isOpen) {
      return res.status(423).json({
        success: false,
        shopClosed: true,
        message: 'Our restaurant is closed today. Please check our shop timings.',
      });
    }

    const [openHour, openMinute] = todayTiming.openTime.split(':').map(Number);
    const [closeHour, closeMinute] = todayTiming.closeTime.split(':').map(Number);

    const opening = openHour * 60 + openMinute;
    const closing = closeHour * 60 + closeMinute;

    if (currentMinutes < opening || currentMinutes >= closing) {
      return res.status(423).json({
        success: false,
        shopClosed: true,
        message: 'Our restaurant is currently closed. Please order during shop timings.',
      });
    }

    return next();
  } catch (error) {
    console.error('Shop availability check failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify restaurant availability.',
    });
  }
}