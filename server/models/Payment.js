const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  receiptNo:       { type: String },
  saleId:          { type: String },
  invoiceNo:       { type: String },
  invoiceId:       { type: String },
  customerId:      { type: String },
  customerName:    { type: String },
  vehicleName:     { type: String },
  amount:          { type: Number, required: true },
  paymentMode:     { type: String, default: 'Cash' },
  paymentType:     { type: String, default: 'Payment' }, // Down Payment, Full Settlement, EMI, etc.
  transactionRef:  { type: String },
  paymentDate:     { type: String },
  status:          { type: String, default: 'Cleared' },
  notes:           { type: String },
  // Legacy fields
  paymentId:       { type: String },
  transactionType: { type: String },
  referenceId:     { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);