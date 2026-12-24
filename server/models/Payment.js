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
      'DOWN_PAYMENT',
      'VEHICLE_PURCHASE',
      'REPAIR_BILL',
      'FINANCE_EMI',
      'LOAN_EMI',
      'LATE_FEE',
      'RTO_AGENT_FEE',
      'RTO_EXPENSE',
      'SPARE_PARTS',
      'SHOWROOM_EXPENSE',
      'WORKSHOP_LABOUR',
      'FUEL',
      'SALARY',
      'RENT',
      'TEA_SNACKS',
      'OFFICE_EXPENSE',
      'OTHER'
    ],
    default: 'VEHICLE_SALE'
  },

  amount:          { type: Number, required: true, min: 1 },
  paymentMode:     {
    type: String,
    default: 'Cash',
    set: (v) => {
      if (!v) return 'Cash';
      const s = String(v).trim();
      if (/upi|phonepe|gpay|paytm/i.test(s)) return 'UPI';
      if (/bank|neft|rtgs|imps|transfer/i.test(s)) return 'Bank Transfer';
      if (/cheque/i.test(s)) return 'Cheque';
      if (/card/i.test(s)) return 'Card';
      if (/cash/i.test(s)) return 'Cash';
      return s;
    }
  },

  partyId:         { type: String, default: '' },
  partyName:       { type: String, required: true, trim: true },
  partyPhone:      { type: String, default: '' },
  partyType:       { type: String, default: 'Customer' }, // Customer, Seller, Vendor, Agent, Staff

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
