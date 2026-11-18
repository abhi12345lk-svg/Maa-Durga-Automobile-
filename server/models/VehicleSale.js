const mongoose = require('mongoose');

const vehicleSaleSchema = new mongoose.Schema({
  saleId:          { type: String, required: true, unique: true },
  invoiceNo:       { type: String },
  saleOrderNumber: { type: String },

  // References
  vehicleId:       { type: String },
  customerId:      { type: String },
  vehicleName:     { type: String },
  customerName:    { type: String },
  customerPhone:   { type: String, default: '' },
  registrationNo:  { type: String, default: '' },
  vin:             { type: String, default: '' },
  salesAgent:      { type: String, default: 'Maa Durga Auto Admin' },

  saleDate:        { type: String },
  deliveryDate:    { type: String },

  // Financials
  sellingPrice:    { type: Number, default: 0 },
  discount:        { type: Number, default: 0 },
  taxRate:         { type: Number, default: 18 },
  taxAmount:       { type: Number, default: 0 },
  totalAmount:     { type: Number, default: 0 },
  totalCost:       { type: Number, default: 0 },
  paidAmount:      { type: Number, default: 0 },
  balanceDue:      { type: Number, default: 0 },
  profit:          { type: Number, default: 0 },

  // Payment / Finance
  paymentMode:     { type: String, default: 'Cash' },
  financeType:     { type: String, default: 'Self-Funded' },
  downPayment:     { type: Number, default: 0 },
  loanAmount:      { type: Number, default: 0 },
  financeBank:     { type: String, default: '' },
  emiAmount:       { type: Number, default: 0 },

  // Status
  invoiceStatus:   { type: String, default: 'Pending' },
  paymentStatus:   { type: String, default: 'Pending' },
  status:          { type: String, default: 'Confirmed' },

  documentsHandover: { type: mongoose.Schema.Types.Mixed, default: '' },
  notes:           { type: String, default: '' }
}, { timestamps: true, strict: false });

module.exports = mongoose.model('VehicleSale', vehicleSaleSchema);
