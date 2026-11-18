const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  expenseId:        { type: String, unique: true },
  title:            { type: String, required: true },
  category:         { 
    type: String, 
    default: 'Showroom Rent' 
  },
  amount:           { type: Number, required: true, default: 0 },
  expense_date:     { type: Date, default: Date.now },
  payment_mode:     { type: String, default: 'Bank Transfer' },
  vendor_or_payee:  { type: String, default: '' },
  status:           { type: String, default: 'Approved' },
  notes:            { type: String, default: '' },
  approved_by:      { type: String, default: 'Admin' }
}, { timestamps: true });

expenseSchema.pre('save', function () {
  if (!this.expenseId) {
    this.expenseId = `EXP-${Date.now()}`;
  }
});

module.exports = mongoose.model('Expense', expenseSchema);
