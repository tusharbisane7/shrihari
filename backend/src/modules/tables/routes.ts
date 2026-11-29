
import { Router } from 'express';
import mongoose from 'mongoose';
import QRCode from 'qrcode';

import Table from '../../models/Table.js';
import { requireAdmin } from '../../middleware/adminAuth.js';

const router = Router();

// All table management routes require admin authentication.
router.use(requireAdmin);

// =====================================================
// GENERATE TABLE QR URL
// =====================================================

const getQrUrl = (tableNumber: string) => {
  const clientUrl = (
    process.env.CLIENT_URL || 'http://localhost:5173'
  ).replace(/\/+$/, '');

  return `${clientUrl}/login?table=${encodeURIComponent(
    tableNumber
  )}`;
};

// =====================================================
// GET ALL TABLES
// ADMIN ONLY
// GET /api/tables
// =====================================================

router.get('/', async (_req, res) => {
  try {
    const tables = await Table.find().sort({
      createdAt: 1,
    });

    return res.json({
      success: true,
      tables,
    });
  } catch (error) {
    console.error('Fetch tables error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch tables',
    });
  }
});

// =====================================================
// CREATE TABLE
// ADMIN ONLY
// POST /api/tables
// =====================================================

router.post('/', async (req, res) => {
  try {
    const tableNumber = String(
      req.body.tableNumber || ''
    ).trim();

    if (!tableNumber) {
      return res.status(400).json({
        success: false,
        message: 'Table number is required',
      });
    }

    const existingTable = await Table.findOne({
      tableNumber,
    });

    if (existingTable) {
      return res.status(409).json({
        success: false,
        message: 'This table number already exists',
      });
    }

    const qrUrl = getQrUrl(tableNumber);

    const table = await Table.create({
      tableNumber,
      qrUrl,
      active: req.body.active !== false,
    });

    const qrData = await QRCode.toDataURL(qrUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'H',
    });

    return res.status(201).json({
      success: true,
      message: 'Table created successfully',
      table,
      qrData,
    });
  } catch (error: any) {
    console.error('Create table error:', error);

    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'This table number already exists',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create table',
    });
  }
});

// =====================================================
// UPDATE TABLE
// ADMIN ONLY
// PUT /api/tables/:id
// =====================================================

router.put('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid table ID',
      });
    }

    const table = await Table.findById(req.params.id);

    if (!table) {
      return res.status(404).json({
        success: false,
        message: 'Table not found',
      });
    }

    if (req.body.tableNumber !== undefined) {
      const tableNumber = String(
        req.body.tableNumber
      ).trim();

      if (!tableNumber) {
        return res.status(400).json({
          success: false,
          message: 'Table number cannot be empty',
        });
      }

      const duplicate = await Table.findOne({
        tableNumber,
        _id: {
          $ne: table._id,
        },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: 'This table number is already in use',
        });
      }

      table.tableNumber = tableNumber;

      // Regenerate QR URL when table number changes.
      table.qrUrl = getQrUrl(tableNumber);
    }

    if (typeof req.body.active === 'boolean') {
      table.active = req.body.active;
    }

    await table.save();

    const qrData = await QRCode.toDataURL(
      table.qrUrl || getQrUrl(table.tableNumber),
      {
        width: 320,
        margin: 2,
        errorCorrectionLevel: 'H',
      }
    );

    return res.json({
      success: true,
      message: 'Table updated successfully',
      table,
      qrData,
    });
  } catch (error: any) {
    console.error('Update table error:', error);

    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'This table number already exists',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to update table',
    });
  }
});

// =====================================================
// GET TABLE QR
// ADMIN ONLY
// GET /api/tables/:id/qr
// =====================================================

router.get('/:id/qr', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid table ID',
      });
    }

    const table = await Table.findById(req.params.id);

    if (!table) {
      return res.status(404).json({
        success: false,
        message: 'Table not found',
      });
    }

    const qrUrl =
      table.qrUrl || getQrUrl(table.tableNumber);

    const qrData = await QRCode.toDataURL(qrUrl, {
      width: 400,
      margin: 2,
      errorCorrectionLevel: 'H',
    });

    return res.json({
      success: true,
      qrData,
      qrUrl,
    });
  } catch (error) {
    console.error('Generate QR error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to generate QR code',
    });
  }
});

export default router;
