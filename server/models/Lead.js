const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema({
  leadId:           { type: String, required: true, unique: true },
  name:             { type: String, required: true },
  customerName:     { type: String },
  phone:            { type: String, required: true },
  customerPhone:    { type: String },
  email:            { type: String, default: '' },
  vehicleInterest:  { type: String, default: '' },
  budget:           { type: Number, default: 0 },
  priceQuoted:      { type: Number, default: 0 },
  leadSource:       { type: String, default: 'Showroom Walk-in' },
  status:           { type: String, default: 'Warm' }, // Hot, Warm, Cold, Won, Lost, Closed
  nextFollowUp:     { type: Date },
  notes:            { type: String, default: '' }
}, { timestamps: true });

leadSchema.pre('validate', function () {
  if (!this.name && this.customerName) this.name = this.customerName;
  if (!this.customerName && this.name) this.customerName = this.name;
  if (!this.phone && this.customerPhone) this.phone = this.customerPhone;
  if (!this.customerPhone && this.phone) this.customerPhone = this.phone;
});

module.exports = mongoose.model('Lead', leadSchema);
