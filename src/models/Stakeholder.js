const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const addressSchema = new mongoose.Schema({
  street: String,
  city: String,
  state: String,
  country: String,
  postalCode: String,
  coordinates: {
    latitude: Number,
    longitude: Number
  }
});

const contactInfoSchema = new mongoose.Schema({
  email: { type: String, required: true },
  phone: String,
  website: String,
  contactPerson: String
});

const licenseSchema = new mongoose.Schema({
  type: String,
  number: String,
  issuer: String,
  issueDate: Date,
  expiryDate: Date,
  status: { type: String, enum: ['active', 'expired', 'suspended'], default: 'active' }
});

const reputationSchema = new mongoose.Schema({
  score: { type: Number, min: 0, max: 100, default: 50 },
  totalTransactions: { type: Number, default: 0 },
  successfulTransactions: { type: Number, default: 0 },
  disputes: { type: Number, default: 0 },
  lastUpdated: { type: Date, default: Date.now }
});

const stakeholderSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['farmer', 'processor', 'exporter', 'importer', 'retailer', 'regulator', 'logistics'],
    required: true 
  },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  credentials: {
    licenses: [licenseSchema],
    certifications: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Certification' }],
    publicKey: String,
    walletAddress: String
  },
  location: addressSchema,
  contactInfo: contactInfoSchema,
  reputation: reputationSchema,
  isActive: { type: Boolean, default: true },
  lastLogin: Date,
  role: {
    type: String,
    enum: ['admin', 'manager', 'operator', 'viewer'],
    default: 'operator'
  },
  permissions: [{
    resource: String,
    actions: [String]
  }],
  twoFactorEnabled: { type: Boolean, default: false },
  twoFactorSecret: String
}, {
  timestamps: true
});

// Hash password before saving
stakeholderSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
stakeholderSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Update reputation score
stakeholderSchema.methods.updateReputation = function(transactionSuccess) {
  this.reputation.totalTransactions += 1;
  if (transactionSuccess) {
    this.reputation.successfulTransactions += 1;
  }
  
  const successRate = this.reputation.successfulTransactions / this.reputation.totalTransactions;
  this.reputation.score = Math.round(successRate * 100);
  this.reputation.lastUpdated = new Date();
  
  return this.save();
};

// Indexes
stakeholderSchema.index({ email: 1 });
stakeholderSchema.index({ type: 1 });
stakeholderSchema.index({ 'location.country': 1 });
stakeholderSchema.index({ isActive: 1 });

module.exports = mongoose.model('Stakeholder', stakeholderSchema);