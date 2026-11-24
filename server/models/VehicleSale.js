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
  netProfit:       { type: Number, default: 0 },

  // 1-Month Post-Sale Showroom Warranty Tracking
  warrantyPeriodDays:  { type: Number, default: 30 },
  warrantyClaimsCost:  { type: Number, default: 0 }, // Sum of after-sale warranty repairs
  adjustedNetProfit:   { type: Number, default: 0 }, // netProfit - warrantyClaimsCost
  warrantyClaims: [{
    claimId:           { type: String },
    repairId:          { type: String },
    repairJobId:       { type: String },
    complaintDate:     { type: Date, default: Date.now },
    complaintText:     { type: String, default: '' },
    customerComplaint: { type: String, default: '' },
    partsReplaced:     { type: mongoose.Schema.Types.Mixed, default: '' },
    costBorne:         { type: Number, default: 0 },
    totalClaimCost:    { type: Number, default: 0 },
    partsCost:         { type: Number, default: 0 },
    labourCost:        { type: Number, default: 0 },
    resolvedDate:      { type: Date, default: Date.now },
    technicianName:    { type: String, default: '' },
    resolutionSummary: { type: String, default: '' },
    costBorneBy:       { type: String, default: 'Dealership (Full)' },
    status:            { type: String, default: 'Resolved' }
  }],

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
