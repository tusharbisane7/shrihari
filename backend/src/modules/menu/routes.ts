
import { Router } from 'express';
import mongoose from 'mongoose';

import MenuItem from '../../models/MenuItem.js';
import { requireAdmin } from '../../middleware/adminAuth.js';

const router = Router();

// =====================================================
// FOOD PREPARATION TIME OPTIONS
// =====================================================

export const PREPARATION_TIME_OPTIONS = [
  2,
  5,
  10,
  15,
  20,
] as const;

// =====================================================
// NORMALIZE MENU DATA
// =====================================================

function normalizeMenuData(body: any) {
  const discountType: 'flat' | 'percentage' =
    body.discountType === 'flat' ? 'flat' : 'percentage';

  const discountValue = Number(
    body.discountValue ?? body.discount ?? 0
  );

  return {
    name: String(body.name || '').trim(),

    category: String(body.category || '').trim(),

    description: String(body.description || ''),

    image: String(body.image || '').trim(),

    halfPrice:
      body.halfPrice === '' ||
      body.halfPrice === null ||
      body.halfPrice === undefined
        ? null
        : Number(body.halfPrice),

    fullPrice: Number(body.fullPrice),

    discountType,

    discountValue,

    discount:
      discountType === 'percentage' ? discountValue : 0,

    // Preparation time in minutes
    prepMinutes: Number(body.prepMinutes ?? 10),

    available: body.available !== false,
  };
}

// =====================================================
// VALIDATE MENU DATA
// =====================================================

function validateMenuData(data: any) {
  if (!data.name) {
    return 'Food name is required';
  }

  if (!data.category) {
    return 'Category is required';
  }

  // Full price validation
  if (
    !Number.isFinite(data.fullPrice) ||
    data.fullPrice < 0
  ) {
    return 'Enter a valid full price';
  }

  // Half price validation
  if (
    data.halfPrice !== null &&
    (
      !Number.isFinite(data.halfPrice) ||
      data.halfPrice < 0
    )
  ) {
    return 'Enter a valid half price';
  }

  // Discount validation
  if (
    !Number.isFinite(data.discountValue) ||
    data.discountValue < 0
  ) {
    return 'Enter a valid discount';
  }

  if (
    data.discountType === 'percentage' &&
    data.discountValue > 100
  ) {
    return 'Percentage discount cannot exceed 100%';
  }

  if (
    data.discountType === 'flat' &&
    data.discountValue > data.fullPrice
  ) {
    return 'Flat discount cannot exceed the full price';
  }

  // Preparation time validation
  if (
    !PREPARATION_TIME_OPTIONS.includes(
      data.prepMinutes as (typeof PREPARATION_TIME_OPTIONS)[number]
    )
  ) {
    return 'Preparation time must be 2, 5, 10, 15 or 20 minutes';
  }

  return null;
}

// =====================================================
// GET ALL MENU ITEMS
// PUBLIC
// GET /api/menu
// =====================================================

router.get('/', async (_req, res) => {
  try {
    const items = await MenuItem.find().sort({
      category: 1,
      name: 1,
    });

    return res.json(items);
  } catch (error) {
    console.error('Menu fetch error:', error);

    return res.status(500).json({
      message: 'Unable to fetch menu',
    });
  }
});

// =====================================================
// GET SINGLE MENU ITEM
// PUBLIC
// GET /api/menu/:id
// =====================================================

router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid menu ID',
      });
    }

    const item = await MenuItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({
        message: 'Menu item not found',
      });
    }

    return res.json(item);
  } catch (error) {
    console.error('Menu item fetch error:', error);

    return res.status(500).json({
      message: 'Unable to fetch menu item',
    });
  }
});

// =====================================================
// ADD MENU ITEM
// ADMIN ONLY
// POST /api/menu
// =====================================================

router.post('/', requireAdmin, async (req, res) => {
  try {
    const data = normalizeMenuData(req.body);

    const validationError = validateMenuData(data);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const item = await MenuItem.create(data);

    return res.status(201).json(item);
  } catch (error: any) {
    console.error('Menu create error:', error);

    return res.status(400).json({
      message: error.message || 'Unable to create menu item',
    });
  }
});

// =====================================================
// UPDATE MENU ITEM
// ADMIN ONLY
// PATCH /api/menu/:id
// =====================================================

router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid menu ID',
      });
    }

    const existing = await MenuItem.findById(req.params.id);

    if (!existing) {
      return res.status(404).json({
        message: 'Menu item not found',
      });
    }

    // Preserve existing values when only selected fields
    // are being updated.
    const data = normalizeMenuData({
      ...existing.toObject(),
      ...req.body,
    });

    const validationError = validateMenuData(data);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const updated = await MenuItem.findByIdAndUpdate(
      req.params.id,
      data,
      {
        returnDocument: 'after',
        runValidators: true,
      }
    );

    return res.json(updated);
  } catch (error: any) {
    console.error('Menu update error:', error);

    return res.status(400).json({
      message: error.message || 'Unable to update menu item',
    });
  }
});

// =====================================================
// DELETE MENU ITEM
// ADMIN ONLY
// DELETE /api/menu/:id
// =====================================================

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid menu ID',
      });
    }

    const deleted = await MenuItem.findByIdAndDelete(
      req.params.id
    );

    if (!deleted) {
      return res.status(404).json({
        message: 'Menu item not found',
      });
    }

    return res.json({
      success: true,
      message: 'Menu item deleted successfully',
    });
  } catch (error) {
    console.error('Menu delete error:', error);

    return res.status(500).json({
      message: 'Unable to delete menu item',
    });
  }
});

export default router;
