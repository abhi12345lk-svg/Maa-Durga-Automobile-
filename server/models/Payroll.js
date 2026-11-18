const mongoose = require('mongoose');

const payrollSchema = new mongoose.Schema({
  payrollId:        { type: String, unique: true },
  staff_id:         { type: String, required: true },
  staff_name:       { type: String, default: '' },
  payroll_period:   { type: String, default: '2026-10' },
  base_salary:      { type: Number, default: 0 },
  sales_incentive:  { type: Number, default: 0 },
  allowances:       { type: Number, default: 0 },
  deductions:       { type: Number, default: 0 },
  net_salary:       { type: Number, default: 0 },
  payment_mode:     { type: String, default: 'Direct Bank Transfer' },
  status:           { type: String, default: 'Paid' },
  payment_date:     { type: String, default: () => new Date().toISOString().split('T')[0] },
  notes:            { type: String, default: '' }
}, { timestamps: true });

payrollSchema.pre('save', function () {
  if (!this.payrollId) {
    this.payrollId = `PAY-${Date.now()}`;
  }
  this.net_salary = (this.base_salary || 0) + (this.sales_incentive || 0) + (this.allowances || 0) - (this.deductions || 0);
});

module.exports = mongoose.model('Payroll', payrollSchema);
