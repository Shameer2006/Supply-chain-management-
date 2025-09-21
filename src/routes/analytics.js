const express = require('express');
const TeaProduct = require('../models/TeaProduct');
const SupplyChainTransaction = require('../models/SupplyChainTransaction');
const Stakeholder = require('../models/Stakeholder');
const logger = require('../utils/logger');

const router = express.Router();

// Get dashboard analytics
router.get('/dashboard', async (req, res) => {
  try {
    const { timeframe = '30d' } = req.query;
    const daysBack = timeframe === '7d' ? 7 : timeframe === '30d' ? 30 : 90;
    const startDate = new Date(Date.now() - (daysBack * 24 * 60 * 60 * 1000));

    const [
      totalProducts,
      totalTransactions,
      activeStakeholders,
      productsByStatus,
      transactionsByType,
      topOrigins,
      qualityDistribution
    ] = await Promise.all([
      TeaProduct.countDocuments({ createdAt: { $gte: startDate } }),
      SupplyChainTransaction.countDocuments({ timestamp: { $gte: startDate } }),
      Stakeholder.countDocuments({ lastLogin: { $gte: startDate }, isActive: true }),
      
      TeaProduct.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      
      SupplyChainTransaction.aggregate([
        { $match: { timestamp: { $gte: startDate } } },
        { $group: { _id: '$transactionType', count: { $sum: 1 } } }
      ]),
      
      TeaProduct.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        { $group: { _id: '$origin.country', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 }
      ]),
      
      TeaProduct.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        { $group: { _id: '$quality.grade', count: { $sum: 1 } } }
      ])
    ]);

    res.json({
      success: true,
      data: {
        overview: {
          totalProducts,
          totalTransactions,
          activeStakeholders
        },
        productsByStatus: productsByStatus.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        transactionsByType: transactionsByType.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        topOrigins,
        qualityDistribution: qualityDistribution.reduce((acc, item) => {
          acc[item._id || 'ungraded'] = item.count;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    logger.error('Analytics dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get supply chain performance metrics
router.get('/performance', async (req, res) => {
  try {
    const { timeframe = '30d' } = req.query;
    const daysBack = timeframe === '7d' ? 7 : timeframe === '30d' ? 30 : 90;
    const startDate = new Date(Date.now() - (daysBack * 24 * 60 * 60 * 1000));

    const [
      avgTransitTime,
      verificationRate,
      stakeholderPerformance
    ] = await Promise.all([
      // Calculate average transit time
      SupplyChainTransaction.aggregate([
        { $match: { timestamp: { $gte: startDate }, transactionType: 'delivery' } },
        {
          $lookup: {
            from: 'supplychaintransactions',
            localField: 'productId',
            foreignField: 'productId',
            as: 'allTransactions'
          }
        },
        {
          $project: {
            transitTime: {
              $subtract: [
                '$timestamp',
                { $min: '$allTransactions.timestamp' }
              ]
            }
          }
        },
        {
          $group: {
            _id: null,
            avgTransitTime: { $avg: '$transitTime' }
          }
        }
      ]),
      
      // Calculate verification rate
      SupplyChainTransaction.aggregate([
        { $match: { timestamp: { $gte: startDate } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            verified: { $sum: { $cond: ['$verified', 1, 0] } }
          }
        },
        {
          $project: {
            verificationRate: { $multiply: [{ $divide: ['$verified', '$total'] }, 100] }
          }
        }
      ]),
      
      // Stakeholder performance
      Stakeholder.aggregate([
        { $match: { isActive: true } },
        {
          $project: {
            name: 1,
            type: 1,
            reputationScore: '$reputation.score',
            totalTransactions: '$reputation.totalTransactions',
            successRate: {
              $cond: {
                if: { $gt: ['$reputation.totalTransactions', 0] },
                then: {
                  $multiply: [
                    { $divide: ['$reputation.successfulTransactions', '$reputation.totalTransactions'] },
                    100
                  ]
                },
                else: 0
              }
            }
          }
        },
        { $sort: { reputationScore: -1 } },
        { $limit: 10 }
      ])
    ]);

    res.json({
      success: true,
      data: {
        avgTransitTime: avgTransitTime[0]?.avgTransitTime || 0,
        verificationRate: verificationRate[0]?.verificationRate || 0,
        stakeholderPerformance
      }
    });
  } catch (error) {
    logger.error('Performance analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;