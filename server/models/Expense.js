const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  expenseId:        { type: String, unique: true },
  title:            { type: String, required: true, trim: true },
  category: { 
    type: String, 
    default: 'Showroom Operational' 
  },
  amount:           { type: Number, required: true, min: 1 },
  date:             { type: Date, default: Date.now },
  expense_date:     { type: Date }, // Legacy alias
  payment_mode:     { type: String, enum: ['Cash', 'Bank', 'UPI', 'Cheque'], default: 'Cash' },
  vendor_or_payee:  { type: String, default: '' },
  vehicleRegNo:     { type: String, default: '' }, // If maintenance/repair related
  status:           { type: String, default: 'Approved' },
  notes:            { type: String, default: '' },
  approved_by:      { type: String, default: 'Admin' }
}, { timestamps: true, strict: false });

expenseSchema.pre('save', function () {
  if (!this.expenseId) {
    this.expenseId = `MDA-EXP-${Date.now().toString().slice(-6)}`;
  }
  if (!this.expense_date) this.expense_date = this.date;
});

module.exports = mongoose.model('Expense', expenseSchema);
