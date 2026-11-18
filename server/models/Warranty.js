const mongoose = require('mongoose');

const warrantySchema = new mongoose.Schema({
  warrantyId:         { type: String, unique: true },
  policyNo:           { type: String },
  vehicleId:          { type: String },
  vehicleName:        { type: String, default: '' },
  customerName:       { type: String, default: '' },
  customerPhone:      { type: String, default: '' },
  warrantyType:       { type: String, default: 'Comprehensive' }, // Comprehensive | Powertrain | Extended
  provider:           { type: String, default: 'OEM Manufacturer' },
  durationMonths:     { type: Number, default: 24 },
  startDate:          { type: Date, default: Date.now },
  expiryDate:         { type: Date },
  maxCoverageAmount:  { type: Number, default: 500000 },
  status:             { type: String, default: 'Active' }, // Active | Expired | Claimed
  terms:              { type: String, default: '' }
}, { timestamps: true });

warrantySchema.pre('save', function () {
  if (!this.warrantyId) {
    this.warrantyId = `WAR-${Date.now()}`;
  }
  if (!this.policyNo) {
    this.policyNo = `POL-${Date.now()}`;
  }
  if (!this.expiryDate && this.startDate) {
    const exp = new Date(this.startDate);
    exp.setMonth(exp.getMonth() + (this.durationMonths || 24));
    this.expiryDate = exp;
  }
});

module.exports = mongoose.model('Warranty', warrantySchema);
