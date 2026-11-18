const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  billId:         { type: String },
  billNumber:     { type: String },
  jobCardId:      { type: mongoose.Schema.Types.Mixed },
  customerId:     { type: mongoose.Schema.Types.Mixed },
  customerName:   { type: String },
  vehicleId:      { type: mongoose.Schema.Types.Mixed },
  vehicleName:    { type: String },
  labour:         { type: Number, default: 0 },
  parts:          { type: Number, default: 0 },
  tax:            { type: Number, default: 0 },
  discount:       { type: Number, default: 0 },
  total:          { type: Number, default: 0 },
  grandTotal:     { type: Number, default: 0 },
  totalAmount:    { type: Number, default: 0 },
  paid:           { type: Number, default: 0 },
  paidAmount:     { type: Number, default: 0 },
  due:            { type: Number, default: 0 },
  balanceDue:     { type: Number, default: 0 },
  paymentStatus:  { type: String, default: 'PAID' },
  status:         { type: String, default: 'Paid' }
}, { timestamps: true, strict: false });

module.exports = mongoose.model('ServiceBill', schema);