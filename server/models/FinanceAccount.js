const mongoose = require('mongoose');

const emiInstallmentSchema = new mongoose.Schema({
  emiNumber:       { type: Number, required: true },
  dueDate:         { type: Date, required: true },
  amount:          { type: Number, required: true },
  paidAmount:      { type: Number, default: 0 },
  status:          { type: String, enum: ['Pending', 'Partial', 'Paid', 'Overdue', 'Bounced'], default: 'Pending' },
  paymentDate:     { type: Date },
  receiptNo:       { type: String, default: '' },
  penaltyApplied:  { type: Number, default: 0 },
  bounceDate:      { type: Date },
  bounceCharge:    { type: Number, default: 0 },
  bounceReason:    { type: String, default: '' }
}, { _id: false });

const financeAccountSchema = new mongoose.Schema({
  financeId:          { type: String, required: true, unique: true },
  vehicleId:          { type: String, default: '' },
  registrationNumber: { type: String, required: true, uppercase: true, trim: true },
  vehicleName:        { type: String, default: '' },
  
  customerId:         { type: String, default: '' },
  customer:           { type: String, required: true, trim: true },
  customerName:       { type: String }, // Legacy alias
  customerPhone:      { type: String, default: '' },
  
  financeDate:        { type: Date, default: Date.now },
  financeAmount:      { type: Number, required: true, default: 0 },
  interestRate:       { type: Number, default: 12 }, // Annual %
  
  totalEMI:           { type: Number, required: true, default: 12 }, // Tenure in months
  emiDueDate:         { type: Number, default: 5 }, // Day of month (e.g. 5th)
  emiAmount:          { type: Number, required: true, default: 0 },
  emiSource:          { type: String, default: 'HDFC Bank Auto Finance' },
  emiPaymentDate:     { type: Date }, // Last payment date
  
  totalPayable:       { type: Number, default: 0 },
  totalPaid:          { type: Number, default: 0 },
  penalty:            { type: Number, default: 0 },
  overdueCharges:     { type: Number, default: 0 },
  graceDays:          { type: Number, enum: [30, 50, 90], default: 30 },
  latePenalty:        { type: Number, default: 500 },
  outstandingAmount:  { type: Number, default: 0 },
  
  accountClosedStatus:{ type: String, enum: ['Active', 'Closed', 'Settled'], default: 'Active' },
  vehicleSeizedStatus:{ type: String, enum: ['Normal', 'Notice Issued', 'Seized'], default: 'Normal' },
  
  emiSchedule:        [emiInstallmentSchema],
  paymentHistory: [{
    paymentId:        { type: String },
    receiptNo:        { type: String },
    amount:           { type: Number, required: true },
    date:             { type: Date, default: Date.now },
    paymentMode:      { type: String, default: 'Cash' },
    transactionRef:   { type: String, default: '' },
    note:             { type: String, default: '' }
  }],
  
  remarks:            { type: String, default: '' },
  linkedVehicleId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' }
}, { timestamps: true, strict: false });

financeAccountSchema.pre('save', function () {
  if (this.customer && !this.customerName) this.customerName = this.customer;
  if (this.customerName && !this.customer) this.customer = this.customerName;

  // Auto calculate total payable
  if (!this.totalPayable || this.totalPayable === 0) {
    this.totalPayable = Number(this.emiAmount || 0) * Number(this.totalEMI || 1);
  }

  // Recalculate total paid from payment history
  if (Array.isArray(this.paymentHistory)) {
    this.totalPaid = this.paymentHistory.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }

  // Outstanding = (Total Payable + Penalty + Overdue) - Total Paid
  const grossLiability = Number(this.totalPayable || 0) + Number(this.penalty || 0) + Number(this.overdueCharges || 0);
  this.outstandingAmount = Math.max(0, grossLiability - Number(this.totalPaid || 0));

  // If fully paid, mark closed
  if (this.outstandingAmount === 0 && this.totalPaid > 0) {
    this.accountClosedStatus = 'Closed';
  }
});

module.exports = mongoose.model('FinanceAccount', financeAccountSchema);
