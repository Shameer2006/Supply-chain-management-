const express = require('express');
const FinancialTransaction = require('../models/FinancialTransaction');
const SmartContract = require('../models/SmartContract');
const logger = require('../utils/logger');

const router = express.Router();

// Create payment transaction
router.post('/payment', async (req, res) => {
  try {
    const { contractId, amount, currency, toParty, paymentMethod } = req.body;

    const transaction = new FinancialTransaction({
      contractId,
      type: 'payment',
      amount,
      currency,
      fromParty: req.user.id,
      toParty,
      paymentMethod,
      status: 'pending'
    });

    await transaction.save();

    // TODO: Integrate with payment gateway
    // For now, simulate payment processing
    setTimeout(async () => {
      transaction.status = 'completed';
      transaction.transactionHash = `0x${Math.random().toString(16).substring(2)}`;
      await transaction.save();

      // Emit payment completion
      const io = req.app.get('io');
      io.emit('payment-completed', {
        transactionId: transaction._id,
        amount,
        currency,
        fromParty: req.user.name,
        toParty
      });
    }, 2000);

    res.json({
      success: true,
      message: 'Payment initiated successfully',
      data: { transaction }
    });
  } catch (error) {
    logger.error('Payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get financial transactions
router.get('/transactions', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const filter = {
      $or: [
        { fromParty: req.user.id },
        { toParty: req.user.id }
      ]
    };

    if (req.query.type) filter.type = req.query.type;
    if (req.query.status) filter.status = req.query.status;

    const transactions = await FinancialTransaction.find(filter)
      .populate('fromParty', 'name type')
      .populate('toParty', 'name type')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    const total = await FinancialTransaction.countDocuments(filter);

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
    logger.error('Financial transactions fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;