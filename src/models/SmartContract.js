const mongoose = require('mongoose');

const contractExecutionSchema = new mongoose.Schema({
  action: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  transactionHash: String,
  gasUsed: Number,
  result: mongoose.Schema.Types.Mixed,
  triggeredBy: String
});

const contractTermsSchema = new mongoose.Schema({
  deliveryDeadline: Date,
  qualityRequirements: {
    minGrade: String,
    maxMoisture: Number,
    certifications: [String]
  },
  paymentTerms: {
    amount: Number,
    currency: String,
    milestones: [{
      percentage: Number,
      condition: String,
      dueDate: Date
    }]
  },
  penaltyClause: {
    lateDeliveryPenalty: Number,
    qualityViolationPenalty: Number,
    maxPenalty: Number
  }
});

const smartContractSchema = new mongoose.Schema({
  address: { type: String, required: true, unique: true },
  type: {
    type: String,
    enum: ['supply', 'quality', 'payment', 'compliance'],
    required: true
  },
  parties: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' }],
  terms: contractTermsSchema,
  status: {
    type: String,
    enum: ['draft', 'active', 'completed', 'disputed', 'cancelled'],
    default: 'draft'
  },
  executionHistory: [contractExecutionSchema],
  escrowAmount: Number,
  currency: { type: String, default: 'USD' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'TeaProduct' }
}, {
  timestamps: true
});

// Indexes
smartContractSchema.index({ address: 1 });
smartContractSchema.index({ parties: 1 });
smartContractSchema.index({ status: 1 });
smartContractSchema.index({ productId: 1 });

module.exports = mongoose.model('SmartContract', smartContractSchema);