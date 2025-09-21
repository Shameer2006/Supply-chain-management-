const mongoose = require('mongoose');

const geoLocationSchema = new mongoose.Schema({
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  address: String
});

const certificationSchema = new mongoose.Schema({
  type: { type: String, required: true },
  issuer: { type: String, required: true },
  certificateNumber: String,
  issueDate: Date,
  expiryDate: Date,
  documentHash: String
});

const qualityTestSchema = new mongoose.Schema({
  testType: { type: String, required: true },
  result: { type: String, required: true },
  testDate: { type: Date, default: Date.now },
  tester: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' },
  equipment: String,
  conditions: Object
});

const teaProductSchema = new mongoose.Schema({
  batchId: { type: String, required: true, unique: true },
  variety: { type: String, required: true },
  origin: {
    farm: { type: String, required: true },
    region: { type: String, required: true },
    country: { type: String, required: true },
    coordinates: geoLocationSchema
  },
  cultivation: {
    method: { type: String, enum: ['organic', 'conventional'], required: true },
    harvestDate: { type: Date, required: true },
    processingMethod: String,
    seasonalConditions: Object
  },
  quality: {
    grade: String,
    certifications: [certificationSchema],
    testResults: [qualityTestSchema]
  },
  blockchain: {
    transactionHash: String,
    blockNumber: Number,
    timestamp: Date,
    smartContractAddress: String
  },
  currentOwner: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' },
  status: { 
    type: String, 
    enum: ['harvested', 'processing', 'ready_for_export', 'in_transit', 'delivered'],
    default: 'harvested'
  },
  quantity: {
    amount: { type: Number, required: true },
    unit: { type: String, enum: ['kg', 'tons', 'bags'], default: 'kg' }
  },
  packaging: {
    type: String,
    batchSize: Number,
    packagingDate: Date
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
teaProductSchema.index({ batchId: 1 });
teaProductSchema.index({ 'origin.country': 1, 'origin.region': 1 });
teaProductSchema.index({ 'cultivation.harvestDate': 1 });
teaProductSchema.index({ status: 1 });
teaProductSchema.index({ currentOwner: 1 });

module.exports = mongoose.model('TeaProduct', teaProductSchema);