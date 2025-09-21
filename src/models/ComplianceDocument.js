const mongoose = require('mongoose');

const complianceDocumentSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: [
      'certificate_of_origin',
      'phytosanitary_certificate',
      'quality_certificate',
      'organic_certificate',
      'fair_trade_certificate',
      'export_permit',
      'import_permit',
      'customs_declaration'
    ],
    required: true
  },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'TeaProduct', required: true },
  issuer: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder', required: true },
  documentNumber: { type: String, unique: true },
  destinationCountry: String,
  content: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  status: {
    type: String,
    enum: ['draft', 'generated', 'verified', 'approved', 'rejected', 'expired'],
    default: 'draft'
  },
  issueDate: { type: Date, default: Date.now },
  expiryDate: Date,
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' },
  verificationDate: Date,
  digitalSignature: String,
  ipfsHash: String,
  blockchainTxHash: String
}, {
  timestamps: true
});

// Generate document number before saving
complianceDocumentSchema.pre('save', function(next) {
  if (!this.documentNumber) {
    const prefix = this.type.toUpperCase().substring(0, 3);
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    this.documentNumber = `${prefix}-${timestamp}-${random}`.toUpperCase();
  }
  next();
});

// Indexes
complianceDocumentSchema.index({ productId: 1 });
complianceDocumentSchema.index({ type: 1 });
complianceDocumentSchema.index({ status: 1 });
complianceDocumentSchema.index({ expiryDate: 1 });

module.exports = mongoose.model('ComplianceDocument', complianceDocumentSchema);