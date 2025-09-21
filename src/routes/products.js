const express = require('express');
const Joi = require('joi');
const QRCode = require('qrcode');
const TeaProduct = require('../models/TeaProduct');
const SupplyChainTransaction = require('../models/SupplyChainTransaction');
const logger = require('../utils/logger');
const { generateBatchId } = require('../utils/helpers');

const router = express.Router();

// Validation schema for creating tea product
const createProductSchema = Joi.object({
  variety: Joi.string().required(),
  origin: Joi.object({
    farm: Joi.string().required(),
    region: Joi.string().required(),
    country: Joi.string().required(),
    coordinates: Joi.object({
      latitude: Joi.number().required(),
      longitude: Joi.number().required(),
      address: Joi.string()
    }).required()
  }).required(),
  cultivation: Joi.object({
    method: Joi.string().valid('organic', 'conventional').required(),
    harvestDate: Joi.date().required(),
    processingMethod: Joi.string(),
    seasonalConditions: Joi.object()
  }).required(),
  quantity: Joi.object({
    amount: Joi.number().positive().required(),
    unit: Joi.string().valid('kg', 'tons', 'bags').required()
  }).required(),
  quality: Joi.object({
    grade: Joi.string(),
    certifications: Joi.array(),
    testResults: Joi.array()
  })
});

// Create new tea product
router.post('/', async (req, res) => {
  try {
    const { error, value } = createProductSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    // Generate unique batch ID
    const batchId = generateBatchId(value.origin.country, value.variety);
    
    // Create tea product
    const teaProduct = new TeaProduct({
      ...value,
      batchId,
      currentOwner: req.user.id,
      status: 'harvested'
    });

    await teaProduct.save();

    // Create initial supply chain transaction
    const initialTransaction = new SupplyChainTransaction({
      productId: teaProduct._id,
      toParty: req.user.id,
      transactionType: 'harvest',
      location: value.origin.coordinates,
      timestamp: value.cultivation.harvestDate,
      quantity: value.quantity,
      notes: 'Initial harvest registration'
    });

    await initialTransaction.save();

    logger.info(`New tea product created: ${batchId} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      message: 'Tea product created successfully',
      data: { teaProduct }
    });
  } catch (error) {
    logger.error('Product creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get all products (with filtering and pagination)
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build filter object
    const filter = {};
    if (req.query.variety) filter.variety = new RegExp(req.query.variety, 'i');
    if (req.query.country) filter['origin.country'] = req.query.country;
    if (req.query.region) filter['origin.region'] = req.query.region;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.method) filter['cultivation.method'] = req.query.method;

    // Date range filter
    if (req.query.harvestFrom || req.query.harvestTo) {
      filter['cultivation.harvestDate'] = {};
      if (req.query.harvestFrom) {
        filter['cultivation.harvestDate'].$gte = new Date(req.query.harvestFrom);
      }
      if (req.query.harvestTo) {
        filter['cultivation.harvestDate'].$lte = new Date(req.query.harvestTo);
      }
    }

    const products = await TeaProduct.find(filter)
      .populate('currentOwner', 'name type')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await TeaProduct.countDocuments(filter);

    res.json({
      success: true,
      data: {
        products,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    logger.error('Products fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get product by ID or batch ID
router.get('/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;
    
    // Try to find by MongoDB ID first, then by batch ID
    let product = await TeaProduct.findById(identifier).populate('currentOwner', 'name type email');
    
    if (!product) {
      product = await TeaProduct.findOne({ batchId: identifier }).populate('currentOwner', 'name type email');
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Tea product not found'
      });
    }

    res.json({
      success: true,
      data: { product }
    });
  } catch (error) {
    logger.error('Product fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Generate QR code for product
router.get('/:identifier/qr', async (req, res) => {
  try {
    const { identifier } = req.params;
    
    let product = await TeaProduct.findById(identifier);
    if (!product) {
      product = await TeaProduct.findOne({ batchId: identifier });
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Tea product not found'
      });
    }

    // Generate QR code data
    const qrData = {
      batchId: product.batchId,
      variety: product.variety,
      origin: product.origin,
      harvestDate: product.cultivation.harvestDate,
      verificationUrl: `${req.protocol}://${req.get('host')}/api/products/${product.batchId}`
    };

    const qrCodeDataURL = await QRCode.toDataURL(JSON.stringify(qrData));

    res.json({
      success: true,
      data: {
        qrCode: qrCodeDataURL,
        qrData
      }
    });
  } catch (error) {
    logger.error('QR code generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update product status
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    const validStatuses = ['harvested', 'processing', 'ready_for_export', 'in_transit', 'delivered'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    const product = await TeaProduct.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Tea product not found'
      });
    }

    // Update product status
    product.status = status;
    await product.save();

    // Create status change transaction
    const transaction = new SupplyChainTransaction({
      productId: product._id,
      fromParty: product.currentOwner,
      toParty: product.currentOwner,
      transactionType: status === 'processing' ? 'processing' : 'delivery',
      location: product.origin.coordinates,
      notes: notes || `Status updated to ${status}`
    });

    await transaction.save();

    logger.info(`Product ${product.batchId} status updated to ${status}`);

    res.json({
      success: true,
      message: 'Product status updated successfully',
      data: { product }
    });
  } catch (error) {
    logger.error('Status update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Add quality test result
router.post('/:id/quality-test', async (req, res) => {
  try {
    const { id } = req.params;
    const { testType, result, equipment, conditions } = req.body;

    const product = await TeaProduct.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Tea product not found'
      });
    }

    // Add quality test result
    const qualityTest = {
      testType,
      result,
      testDate: new Date(),
      tester: req.user.id,
      equipment,
      conditions
    };

    product.quality.testResults.push(qualityTest);
    await product.save();

    // Create quality test transaction
    const transaction = new SupplyChainTransaction({
      productId: product._id,
      fromParty: req.user.id,
      toParty: product.currentOwner,
      transactionType: 'quality_test',
      location: product.origin.coordinates,
      qualityMetrics: {
        grade: result,
        ...conditions
      },
      notes: `Quality test: ${testType} - ${result}`
    });

    await transaction.save();

    logger.info(`Quality test added for product ${product.batchId}: ${testType}`);

    res.json({
      success: true,
      message: 'Quality test result added successfully',
      data: { product }
    });
  } catch (error) {
    logger.error('Quality test error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;