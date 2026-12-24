const mongoose = require('mongoose');

const ledgerEntrySchema = new mongoose.Schema({
  ledgerId:        { type: String, required: true, unique: true },
  customerId:      { type: String, required: true, index: true },
  customerName:    { type: String, required: true, trim: true },
  customerPhone:   { type: String, default: '' },
  
  date:            { type: Date, default: Date.now },
  transactionType: { type: String, enum: ['DEBIT', 'CREDIT'], required: true },
  
  category: {
    type: String,
    enum: [
      'VEHICLE_SALE',
      'SALE',
      'DOWN_PAYMENT',
      'REPAIR_BILL',
      'REPAIR',
      'SPARE_PARTS',
      'RTO',
      'FINANCE_DISBURSEMENT',
      'FINANCE_CHARGES',
      'EMI_PAYMENT',
      'EMI',
      'LATE_FEE',
      'LOAN_ADVANCE',
      'PENALTY',
      'REFUND',
      'OPENING_BALANCE',
      'OTHER'
    ],
    required: true,
    default: 'OTHER'
  },
  
  referenceNo:     { type: String, required: true }, // e.g. MDA-TXN-0101, Invoice #, Receipt #
  
  debitAmount:     { type: Number, default: 0 },  // Money Owed by Customer (+)
  creditAmount:    { type: Number, default: 0 }, // Money Paid by Customer (-)
  runningBalance:  { type: Number, default: 0 }, // Net Outstanding after this transaction
  
  vehicleId:       { type: String, default: '' },
  vehicleRegNo:    { type: String, default: '' },
  paymentMode:     { type: String, default: 'Cash' }, // Cash, Bank, UPI
  
  notes:           { type: String, default: '' },
  loggedBy:        { type: String, default: 'Admin' }
}, { timestamps: true, strict: false });

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
