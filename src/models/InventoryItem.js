const mongoose = require('mongoose');

const environmentalConditionSchema = new mongoose.Schema({
  temperature: Number,
  humidity: Number,
  timestamp: { type: Date, default: Date.now },
  sensorId: String,
  alertTriggered: { type: Boolean, default: false }
});

const inventoryItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'TeaProduct', required: true },
  location: {
    facilityId: { type: String, required: true },
    warehouseSection: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  quantity: {
    amount: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['kg', 'tons', 'bags'], default: 'kg' }
  },
  status: { 
    type: String, 
    enum: ['in_transit', 'in_storage', 'processing', 'shipped', 'damaged'],
    default: 'in_storage'
  },
  environmentalConditions: [environmentalConditionSchema],
  reorderPoint: { type: Number, default: 0 },
  lastUpdated: { type: Date, default: Date.now },
  iotDeviceIds: [String],
  storageRequirements: {
    minTemperature: Number,
    maxTemperature: Number,
    minHumidity: Number,
    maxHumidity: Number
  }
}, {
  timestamps: true
});

// Indexes
inventoryItemSchema.index({ productId: 1 });
inventoryItemSchema.index({ 'location.facilityId': 1 });
inventoryItemSchema.index({ status: 1 });
inventoryItemSchema.index({ lastUpdated: -1 });

// Virtual for low stock check
inventoryItemSchema.virtual('isLowStock').get(function() {
  return this.quantity.amount <= this.reorderPoint;
});

module.exports = mongoose.model('InventoryItem', inventoryItemSchema);