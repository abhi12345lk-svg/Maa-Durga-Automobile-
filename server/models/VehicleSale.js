const mongoose = require('mongoose');

const vehicleSaleSchema = new mongoose.Schema({
  saleId:         { type: String, required: true, unique: true },
  invoiceNo:      { type: String },
  saleOrderNumber: { type: String },

  // References — store as String for frontend compatibility
  vehicleId:      { type: String },
  customerId:     { type: String },
  vehicleName:    { type: String },
  customerName:   { type: String },
  registrationNo: { type: String },

  saleDate:       { type: String },
  deliveryDate:   { type: String },

  // Financials
  totalAmount:    { type: Number, default: 0 },  // Final invoiced amount
  totalCost:      { type: Number, default: 0 },
  sellingPrice:   { type: Number, default: 0 },
  discount:       { type: Number, default: 0 },
  paidAmount:     { type: Number, default: 0 },
  balanceDue:     { type: Number, default: 0 },
  profit:         { type: Number, default: 0 },

  // Payment / Finance
  paymentMode:    { type: String, default: 'Cash' }, // Cash, Loan, Hire Purchase, etc.
  financeType:    { type: String },
  downPayment:    { type: Number, default: 0 },
  loanAmount:     { type: Number, default: 0 },
  financeBank:    { type: String },
  emiAmount:      { type: Number, default: 0 },

  // Status
  invoiceStatus:  { type: String, default: 'Pending' }, // Paid, Partial, Pending
  status:         { type: String, default: 'Confirmed' },

  documentsHandover: { type: Boolean, default: false },
  notes:          { type: String },

}, { timestamps: true });

module.exports = mongoose.model('VehicleSale', vehicleSaleSchema);
