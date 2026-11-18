const mongoose = require('mongoose');

const quotationSchema = new mongoose.Schema({
  quotationNo:        { type: String, unique: true },
  customerId:         { type: String },
  customerName:       { type: String, required: true },
  customerPhone:      { type: String, default: '' },
  vehicleId:          { type: String },
  vehicleName:        { type: String, default: '' },
  exShowroomPrice:    { type: Number, default: 0 },
  rtoCharges:         { type: Number, default: 0 },
  insuranceAmount:    { type: Number, default: 0 },
  accessoriesAmount:  { type: Number, default: 0 },
  discountAmount:     { type: Number, default: 0 },
  onRoadPrice:        { type: Number, default: 0 },
  validUntil:         { type: Date },
  status:             { type: String, default: 'Draft' }, // Draft | Sent | Accepted | Rejected | Converted
  notes:              { type: String, default: '' }
}, { timestamps: true });

quotationSchema.pre('save', function () {
  if (!this.quotationNo) {
    this.quotationNo = `QUO-${Date.now()}`;
  }
  if (!this.onRoadPrice || this.onRoadPrice === 0) {
    this.onRoadPrice = (this.exShowroomPrice || 0) + (this.rtoCharges || 0) + (this.insuranceAmount || 0) + (this.accessoriesAmount || 0) - (this.discountAmount || 0);
  }
});

module.exports = mongoose.model('Quotation', quotationSchema);
