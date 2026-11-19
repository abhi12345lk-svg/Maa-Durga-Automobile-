const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  paymentId:       { type: String, required: true, unique: true },
  receiptNo:       { type: String },
  
  direction:       { type: String, enum: ['IN', 'OUT'], default: 'IN' },
  paymentType:     { type: String, default: 'Payment In' }, // 'Payment In' | 'Payment Out'
  
  category: {
    type: String,
    enum: [
      'VEHICLE_SALE',
      'VEHICLE_PURCHASE',
      'REPAIR_BILL',
      'FINANCE_EMI',
      'LOAN_EMI',
      'RTO_AGENT_FEE',
      'SPARE_PARTS',
      'SHOWROOM_EXPENSE',
      'OTHER'
    ],
    default: 'VEHICLE_SALE'
  },
  
  amount:          { type: Number, required: true, min: 1 },
  paymentMode:     { type: String, enum: ['Cash', 'Bank', 'UPI', 'Cheque', 'Net Banking', 'Bank Transfer', 'Online', 'Card', 'Other'], default: 'Cash' },
  
  partyId:         { type: String, default: '' },
  partyName:       { type: String, required: true, trim: true },
  partyType:       { type: String, default: 'Customer' }, // Customer, Seller, Vendor, Agent
  
  vehicleId:       { type: String, default: '' },
  vehicleRegNo:    { type: String, default: '' },
  vehicleName:     { type: String, default: '' },
  
  referenceId:     { type: String, default: '' }, // Sale ID, Purchase ID, Loan ID, Repair ID
  transactionRef:  { type: String, default: '' }, // UPI Ref / UTR / Cheque number
  
  paymentDate:     { type: Date, default: Date.now },
  status:          { type: String, enum: ['Cleared', 'Pending', 'Bounced'], default: 'Cleared' },
  
  notes:           { type: String, default: '' },
  recordedBy:      { type: String, default: 'Admin' }
}, { timestamps: true, strict: false });

paymentSchema.pre('save', function () {
  if (!this.receiptNo) this.receiptNo = this.paymentId;
  if (this.direction === 'IN' && !this.paymentType) this.paymentType = 'Payment In';
  if (this.direction === 'OUT' && !this.paymentType) this.paymentType = 'Payment Out';
});

module.exports = mongoose.model('Payment', paymentSchema);
