const mongoose = require('mongoose');

const transactionFeeSchema = new mongoose.Schema({
  type: { type: String, required: true },
  amount: { type: Number, required: true },
  currency: { type: String, required: true }
});

const financialTransactionSchema = new mongoose.Schema({
  contractId: String,
  type: {
    type: String,
    enum: ['payment', 'escrow_deposit', 'escrow_release', 'penalty', 'refund'],
    required: true
  },
  amount: { type: Number, required: true },
  currency: { type: String, required: true, default: 'USD' },
  exchangeRate: Number,
  fromParty: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder', required: true },
  toParty: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder', required: true },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'disputed'],
    default: 'pending'
  },
  paymentMethod: {
    type: String,
    enum: ['crypto', 'bank_transfer', 'credit_card'],
    required: true
  },
  transactionHash: String,
  timestamp: { type: Date, default: Date.now },
  fees: [transactionFeeSchema],
  description: String,
  metadata: mongoose.Schema.Types.Mixed
}, {
  timestamps: true
});

// Indexes
financialTransactionSchema.index({ fromParty: 1 });
financialTransactionSchema.index({ toParty: 1 });
financialTransactionSchema.index({ status: 1 });
financialTransactionSchema.index({ timestamp: -1 });

module.exports = mongoose.model('FinancialTransaction', financialTransactionSchema);