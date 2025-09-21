const express = require('express');
const Joi = require('joi');
const InventoryItem = require('../models/InventoryItem');
const TeaProduct = require('../models/TeaProduct');
const logger = require('../utils/logger');

const router = express.Router();

// Get inventory items with filtering
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Build filter
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.facilityId) filter['location.facilityId'] = req.query.facilityId;
    if (req.query.lowStock === 'true') {
      filter.$expr = { $lte: ['$quantity.amount', '$reorderPoint'] };
    }

    const items = await InventoryItem.find(filter)
      .populate('productId', 'batchId variety origin')
      .sort({ lastUpdated: -1 })
      .skip(skip)
      .limit(limit);

    const total = await InventoryItem.countDocuments(filter);

    res.json({
      success: true,
      data: {
        items,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    logger.error('Inventory fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update inventory levels
router.patch('/:id/quantity', async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, reason } = req.body;

    const item = await InventoryItem.findById(id);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found'
      });
    }

    const oldAmount = item.quantity.amount;
    item.quantity.amount = amount;
    item.lastUpdated = new Date();
    await item.save();

    // Check reorder point
    if (amount <= item.reorderPoint) {
      // Emit low stock alert
      const io = req.app.get('io');
      io.emit('low-stock-alert', {
        itemId: item._id,
        productId: item.productId,
        currentAmount: amount,
        reorderPoint: item.reorderPoint,
        facility: item.location.facilityId
      });
    }

    logger.info(`Inventory updated: ${id} from ${oldAmount} to ${amount} - ${reason}`);

    res.json({
      success: true,
      message: 'Inventory updated successfully',
      data: { item }
    });
  } catch (error) {
    logger.error('Inventory update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;