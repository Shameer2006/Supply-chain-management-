const express = require('express');
const TeaProduct = require('../models/TeaProduct');
const SupplyChainTransaction = require('../models/SupplyChainTransaction');
const Stakeholder = require('../models/Stakeholder');
const logger = require('../utils/logger');

const router = express.Router();

// Get complete traceability history for a product
router.get('/product/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;
    
    // Find product by ID or batch ID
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

    // Get all transactions for this product
    const transactions = await SupplyChainTransaction.find({ productId: product._id })
      .populate('fromParty', 'name type location contactInfo')
      .populate('toParty', 'name type location contactInfo')
      .populate('verifiedBy', 'name type')
      .sort({ timestamp: 1 });

    // Build traceability chain
    const traceabilityChain = transactions.map(transaction => ({
      id: transaction._id,
      type: transaction.transactionType,
      timestamp: transaction.timestamp,
      from: transaction.fromParty,
      to: transaction.toParty,
      location: transaction.location,
      documents: transaction.documents,
      conditions: transaction.conditions,
      qualityMetrics: transaction.qualityMetrics,
      verified: transaction.verified,
      verifiedBy: transaction.verifiedBy,
      blockchain: transaction.blockchain,
      notes: transaction.notes
    }));

    // Calculate journey statistics
    const journeyStats = {
      totalSteps: transactions.length,
      verifiedSteps: transactions.filter(t => t.verified).length,
      totalDistance: calculateTotalDistance(transactions),
      journeyDuration: transactions.length > 0 ? 
        new Date(transactions[transactions.length - 1].timestamp) - new Date(transactions[0].timestamp) : 0,
      stakeholdersInvolved: [...new Set(transactions.flatMap(t => [t.fromParty?._id, t.toParty._id].filter(Boolean)))].length
    };

    res.json({
      success: true,
      data: {
        product: {
          id: product._id,
          batchId: product.batchId,
          variety: product.variety,
          origin: product.origin,
          cultivation: product.cultivation,
          quality: product.quality,
          status: product.status,
          currentOwner: product.currentOwner
        },
        traceabilityChain,
        journeyStats
      }
    });
  } catch (error) {
    logger.error('Traceability fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Transfer product ownership
router.post('/transfer', async (req, res) => {
  try {
    const { productId, toPartyId, location, transactionType, documents, notes } = req.body;

    // Validate required fields
    if (!productId || !toPartyId || !location || !transactionType) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Find product
    const product = await TeaProduct.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Tea product not found'
      });
    }

    // Verify current owner
    if (product.currentOwner.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only current owner can transfer product'
      });
    }

    // Find recipient
    const toParty = await Stakeholder.findById(toPartyId);
    if (!toParty) {
      return res.status(404).json({
        success: false,
        message: 'Recipient stakeholder not found'
      });
    }

    // Create transfer transaction
    const transaction = new SupplyChainTransaction({
      productId: product._id,
      fromParty: req.user.id,
      toParty: toPartyId,
      transactionType,
      location,
      documents: documents || [],
      notes: notes || `Product transferred from ${req.user.name} to ${toParty.name}`,
      quantity: product.quantity
    });

    await transaction.save();

    // Update product owner
    product.currentOwner = toPartyId;
    
    // Update status based on transaction type
    const statusMap = {
      'export': 'in_transit',
      'import': 'delivered',
      'processing': 'processing',
      'retail': 'delivered',
      'delivery': 'delivered'
    };
    
    if (statusMap[transactionType]) {
      product.status = statusMap[transactionType];
    }

    await product.save();

    // Emit real-time update
    const io = req.app.get('io');
    io.emit('product-transferred', {
      productId: product._id,
      batchId: product.batchId,
      from: req.user.name,
      to: toParty.name,
      transactionType,
      timestamp: transaction.timestamp
    });

    logger.info(`Product ${product.batchId} transferred from ${req.user.email} to ${toParty.email}`);

    res.json({
      success: true,
      message: 'Product transferred successfully',
      data: {
        transaction: await SupplyChainTransaction.findById(transaction._id)
          .populate('fromParty', 'name type')
          .populate('toParty', 'name type'),
        product
      }
    });
  } catch (error) {
    logger.error('Transfer error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Verify a transaction
router.patch('/transaction/:id/verify', async (req, res) => {
  try {
    const { id } = req.params;
    const { signature } = req.body;

    const transaction = await SupplyChainTransaction.findById(id);
    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    // Add digital signature
    if (signature) {
      transaction.signatures.push({
        signerId: req.user.id,
        signature,
        timestamp: new Date(),
        publicKey: req.user.publicKey
      });
    }

    // Mark as verified
    await transaction.verify(req.user.id);

    logger.info(`Transaction ${id} verified by ${req.user.email}`);

    res.json({
      success: true,
      message: 'Transaction verified successfully',
      data: { transaction }
    });
  } catch (error) {
    logger.error('Verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get transactions by stakeholder
router.get('/stakeholder/:stakeholderId', async (req, res) => {
  try {
    const { stakeholderId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Build filter
    const filter = {
      $or: [
        { fromParty: stakeholderId },
        { toParty: stakeholderId }
      ]
    };

    if (req.query.type) {
      filter.transactionType = req.query.type;
    }

    if (req.query.verified !== undefined) {
      filter.verified = req.query.verified === 'true';
    }

    const transactions = await SupplyChainTransaction.find(filter)
      .populate('productId', 'batchId variety origin')
      .populate('fromParty', 'name type')
      .populate('toParty', 'name type')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    const total = await SupplyChainTransaction.countDocuments(filter);

    res.json({
      success: true,
      data: {
        transactions,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    logger.error('Stakeholder transactions fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get supply chain analytics
router.get('/analytics/overview', async (req, res) => {
  try {
    const { timeframe = '30d' } = req.query;
    
    // Calculate date range
    const now = new Date();
    const daysBack = timeframe === '7d' ? 7 : timeframe === '30d' ? 30 : 90;
    const startDate = new Date(now.getTime() - (daysBack * 24 * 60 * 60 * 1000));

    // Aggregate statistics
    const [
      totalProducts,
      totalTransactions,
      verifiedTransactions,
      activeStakeholders,
      transactionsByType,
      transactionsByDay
    ] = await Promise.all([
      TeaProduct.countDocuments({ createdAt: { $gte: startDate } }),
      SupplyChainTransaction.countDocuments({ timestamp: { $gte: startDate } }),
      SupplyChainTransaction.countDocuments({ 
        timestamp: { $gte: startDate }, 
        verified: true 
      }),
      Stakeholder.countDocuments({ 
        lastLogin: { $gte: startDate },
        isActive: true 
      }),
      SupplyChainTransaction.aggregate([
        { $match: { timestamp: { $gte: startDate } } },
        { $group: { _id: '$transactionType', count: { $sum: 1 } } }
      ]),
      SupplyChainTransaction.aggregate([
        { $match: { timestamp: { $gte: startDate } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ])
    ]);

    const verificationRate = totalTransactions > 0 ? 
      (verifiedTransactions / totalTransactions * 100).toFixed(2) : 0;

    res.json({
      success: true,
      data: {
        overview: {
          totalProducts,
          totalTransactions,
          verifiedTransactions,
          verificationRate: parseFloat(verificationRate),
          activeStakeholders
        },
        transactionsByType: transactionsByType.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        transactionsByDay: transactionsByDay.map(item => ({
          date: item._id,
          count: item.count
        }))
      }
    });
  } catch (error) {
    logger.error('Analytics fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Helper function to calculate total distance
function calculateTotalDistance(transactions) {
  let totalDistance = 0;
  
  for (let i = 1; i < transactions.length; i++) {
    const prev = transactions[i - 1].location;
    const curr = transactions[i].location;
    
    if (prev.latitude && prev.longitude && curr.latitude && curr.longitude) {
      totalDistance += calculateDistance(
        prev.latitude, prev.longitude,
        curr.latitude, curr.longitude
      );
    }
  }
  
  return Math.round(totalDistance);
}

// Helper function to calculate distance between two points
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

module.exports = router;