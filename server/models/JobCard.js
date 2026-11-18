const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  jobCardId:        { type: String },
  jobCardNumber:    { type: String },
  vehicleId:        { type: mongoose.Schema.Types.Mixed },
  vehicleName:      { type: String },
  customerId:       { type: mongoose.Schema.Types.Mixed },
  customerName:     { type: String },
  technicianName:   { type: String },
  jobType:          { type: String, default: 'General Service' },
  complaint:        { type: String },
  diagnosis:        { type: String },
  bayNumber:        { type: String },
  partsUsed:        [{
    partId: String,
    name: String,
    quantity: Number,
    unitPrice: Number,
    total: Number
  }],
  labourCost:       { type: Number, default: 0 },
  totalPartsCost:   { type: Number, default: 0 },
  totalBill:        { type: Number, default: 0 },
  status:           { type: String, default: 'In Progress' },
  startDate:        { type: Date, default: Date.now },
  completionDate:   { type: Date },
  notes:            { type: String }
}, { timestamps: true, strict: false });

module.exports = mongoose.model('JobCard', schema);