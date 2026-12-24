const mongoose = require('mongoose');

const loanEmiSchema = new mongoose.Schema({
  emiNumber:       { type: Number, required: true },
  dueDate:         { type: Date, required: true },
  amount:          { type: Number, required: true },
  paidAmount:      { type: Number, default: 0 },
  status:          { type: String, enum: ['Pending', 'Partial', 'Paid', 'Overdue', 'Bounced'], default: 'Pending' },
  paymentDate:     { type: Date },
  receiptNo:       { type: String, default: '' },
  penaltyApplied:  { type: Number, default: 0 },
  penaltyPaid:     { type: Number, default: 0 },
  bounceDate:      { type: Date },
  bounceCharge:    { type: Number, default: 0 },
  bounceReason:    { type: String, default: '' }
}, { _id: false });

const loanRecordSchema = new mongoose.Schema({
  loanId:             { type: String, required: true, unique: true },
  loanType:           { type: String, enum: ['Refinance', 'Cash Loan'], required: true, default: 'Cash Loan' },

  vehicleId:          { type: String, default: '' },
  registrationNumber: { type: String, required: true, uppercase: true, trim: true },
  vehicleName:        { type: String, default: '' },

  customerId:         { type: String, default: '' },
  customer:           { type: String, required: true, trim: true },
  customerName:       { type: String },
  customerPhone:      { type: String, default: '' },

  loanDate:           { type: Date, default: Date.now },
  disbursementMode:   { type: String, enum: ['Cash in Hand', 'UPI', 'Bank Transfer'], default: 'Cash in Hand' },
  loanAmount:         { type: Number, required: true, default: 0 }, // Cash Given in Hand
  processingFeePercent:{ type: Number, default: 0 }, // Optional (e.g. 0% or 10%), 1-time non-refundable
  processingFee:      { type: Number, default: 0 },
  financeAmount:      { type: Number, default: 0 }, // Net Principal = loanAmount + processingFee
  monthlyInterestRate:{ type: Number, default: 2 }, // Monthly % rate (e.g. 2%/mo flat)
  monthlyInterestAmount:{ type: Number, default: 0 },
  totalInterestAmount:{ type: Number, default: 0 },
  interestRate:       { type: Number, default: 2 }, // Monthly % alias
  formulaConfigured:  { type: Boolean, default: false },
  gracePolicyMigrated:{ type: Boolean, default: false },

  totalEMI:           { type: Number, required: true, default: 6 },
  firstDueDate:       { type: Date },
  emiDueDate:         { type: Number, default: 10 },
  emiAmount:          { type: Number, required: true, default: 0 },
  emiSource:          { type: String, default: 'Maa Durga Cash Finance Desk' },
  emiPaymentDate:     { type: Date },

  totalPayable:       { type: Number, default: 0 },
  totalPaid:          { type: Number, default: 0 },
  penalty:            { type: Number, default: 0 },
  overdueCharges:     { type: Number, default: 0 }, // autoOverdueInterest + manualOverdueInterest
  autoOverdueInterest:{ type: Number, default: 0 },
  manualOverdueInterest:{ type: Number, default: 0 },
  overdueInterestLog: [{
    emiNumber:        { type: Number },
    monthLabel:       { type: String },
    cycleDate:        { type: Date },
    baseBalance:      { type: Number, default: 0 },
    lateMonths:       { type: Number, default: 1 },
    ratePercent:      { type: Number, default: 0 },
    interestAmount:   { type: Number, default: 0 },
    runningTotalBill: { type: Number, default: 0 },
    reason:           { type: String, default: '' }
  }],
  manualOverdueLog: [{
    months:           { type: Number, default: 1 },
    amount:           { type: Number, default: 0 },
    addedDate:        { type: Date, default: Date.now },
    reason:           { type: String, default: '' }
  }],
  graceDays:          { type: Number, enum: [7, 15, 30, 50, 90], default: 7 },
  lateFeePerMonth:    { type: Number, default: 200 },
  latePenalty:        { type: Number, default: 0 },
  outstandingAmount:  { type: Number, default: 0 },

  accountClosedStatus:{ type: String, enum: ['Active', 'Closed', 'Settled'], default: 'Active' },
  isAccountClosed:    { type: Boolean, default: false },
  vehicleSeizedStatus:{ type: String, enum: ['Normal', 'Notice Issued', 'Seized'], default: 'Normal' },

  documentsHeld:      { type: String, default: 'Original RC Smart Card, Signed Form 29/30, 2 Blank Cheques' },
  releaseDate:        { type: Date },
  releaseNotes:       { type: String, default: '' },

  emiSchedule:        [loanEmiSchema],
  paymentHistory: [{
    paymentId:        { type: String },
    receiptNo:        { type: String },
    amount:           { type: Number, required: true },
    overduePaidAmount:{ type: Number, default: 0 },
    targetEmiNumber:  { type: Number },
    date:             { type: Date, default: Date.now },
    paymentMode:      { type: String, default: 'Cash' },
    transactionRef:   { type: String, default: '' },
    note:             { type: String, default: '' }
  }],

  remarks:            { type: String, default: '' },
  linkedVehicleId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' }
}, { timestamps: true, strict: false });

loanRecordSchema.pre('save', function () {
  if (this.customer && !this.customerName) this.customerName = this.customer;
  if (this.customerName && !this.customer) this.customer = this.customerName;

  if (!this.financeAmount || this.financeAmount === 0) {
    this.financeAmount = Number(this.loanAmount || 0) + Number(this.processingFee || 0);
  }

  if (!this.totalPayable || this.totalPayable === 0) {
    this.totalPayable = Number(this.emiAmount || 0) * Number(this.totalEMI || 1);
  }

  if (Array.isArray(this.paymentHistory)) {
    this.totalPaid = this.paymentHistory.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }

  const gross = Number(this.totalPayable || 0) + Number(this.penalty || 0) + Number(this.overdueCharges || 0);
  this.outstandingAmount = Math.max(0, gross - Number(this.totalPaid || 0));

  if (this.outstandingAmount === 0 && this.totalPaid > 0) {
    if (this.accountClosedStatus === 'Active') {
      this.accountClosedStatus = 'Closed';
    }
    this.isAccountClosed = true;
    if (!this.releaseDate) this.releaseDate = new Date();
  }
});

module.exports = mongoose.model('LoanRecord', loanRecordSchema);
