const mongoose = require('mongoose');

const readReceiptSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder', required: true },
  readAt: { type: Date, default: Date.now }
});

const secureMessageSchema = new mongoose.Schema({
  threadId: String,
  shipmentId: String,
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder', required: true },
  recipientIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Stakeholder' }],
  content: {
    text: String,
    attachments: [{
      name: String,
      type: String,
      hash: String,
      ipfsHash: String,
      size: Number
    }],
    encrypted: { type: Boolean, default: false }
  },
  timestamp: { type: Date, default: Date.now },
  messageType: {
    type: String,
    enum: ['text', 'document', 'alert', 'system'],
    default: 'text'
  },
  readReceipts: [readReceiptSchema],
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal'
  }
}, {
  timestamps: true
});

// Indexes
secureMessageSchema.index({ shipmentId: 1, timestamp: -1 });
secureMessageSchema.index({ senderId: 1 });
secureMessageSchema.index({ recipientIds: 1 });

module.exports = mongoose.model('SecureMessage', secureMessageSchema);