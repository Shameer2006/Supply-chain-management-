const mongoose = require('mongoose');

const digitalSignatureSchema = new mongoose.Schema({
  signerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder', required: true },
  signature: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  publicKey: String
});

const environmentalConditionSchema = new mongoose.Schema({
  temperature: Number,
  humidity: Number,
  pressure: Number,
  timestamp: { type: Date, default: Date.now },
  sensorId: String,
  location: {
    latitude: Number,
    longitude: Number
  }
});

const documentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, required: true },
  hash: { type: String, required: true },
  ipfsHash: String,
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' },
  uploadDate: { type: Date, default: Date.now },
  size: Number,
  verified: { type: Boolean, default: false }
});

const supplyChainTransactionSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'TeaProduct', required: true },
  fromParty: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' },
  toParty: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder', required: true },
  transactionType: { 
    type: String, 
    enum: ['harvest', 'processing', 'quality_test', 'packaging', 'export', 'import', 'retail', 'delivery'],
    required: true 
  },
  location: {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    address: String,
    facility: String
  },
  timestamp: { type: Date, default: Date.now },
  documents: [documentSchema],
  conditions: [environmentalConditionSchema],
  signatures: [digitalSignatureSchema],
  smartContractAddress: String,
  blockchain: {
    transactionHash: String,
    blockNumber: Number,
    gasUsed: Number,
    status: { type: String, enum: ['pending', 'confirmed', 'failed'], default: 'pending' }
  },
  quantity: {
    amount: Number,
    unit: String
  },
  qualityMetrics: {
    grade: String,
    moisture: Number,
    defects: Number,
    aroma: String,
    color: String
  },
  notes: String,
  verified: { type: Boolean, default: false },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' },
  verificationDate: Date
}, {
  timestamps: true
});

// Indexes for efficient querying
supplyChainTransactionSchema.index({ productId: 1, timestamp: -1 });
supplyChainTransactionSchema.index({ fromParty: 1 });
supplyChainTransactionSchema.index({ toParty: 1 });
supplyChainTransactionSchema.index({ transactionType: 1 });
supplyChainTransactionSchema.index({ 'blockchain.transactionHash': 1 });
supplyChainTransactionSchema.index({ timestamp: -1 });

// Virtual for transaction age
supplyChainTransactionSchema.virtual('age').get(function() {
  return Date.now() - this.timestamp.getTime();
});

// Method to verify transaction
supplyChainTransactionSchema.methods.verify = function(verifierId) {
  this.verified = true;
  this.verifiedBy = verifierId;
  this.verificationDate = new Date();
  return this.save();
};

module.exports = mongoose.model('SupplyChainTransaction', supplyChainTransactionSchema);