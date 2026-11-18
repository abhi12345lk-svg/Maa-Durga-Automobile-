const mongoose = require('mongoose');

const procurementSchema = new mongoose.Schema({
  poNumber:       { type: String, unique: true },
  supplier:       { type: String, required: true },
  model:          { type: String, default: '' },
  vin:            { type: String, default: '' },
  category:       { type: String, default: 'Vehicle' }, // Vehicle | Spare Parts
  purchaseCost:   { type: Number, default: 0 },
  orderDate:      { type: Date, default: Date.now },
  expectedDate:   { type: Date },
  status:         { type: String, default: 'Ordered' }, // Ordered | In Transit | Delivered | Cancelled
  notes:          { type: String, default: '' }
}, { timestamps: true });

procurementSchema.pre('save', function () {
  if (!this.poNumber) {
    this.poNumber = `PO-${Date.now()}`;
  }
});

module.exports = mongoose.model('Procurement', procurementSchema);
