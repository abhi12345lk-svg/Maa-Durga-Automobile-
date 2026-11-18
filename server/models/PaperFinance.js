const mongoose = require('mongoose');

const paperFinanceSchema = new mongoose.Schema({
  customerId: { type: String },
  customerName: { type: String, required: true },
  vehicleId: { type: String },
  vehicleRegistrationNo: { type: String },
  amountGiven: { type: Number, required: true, default: 0 },
  interestRate: { type: Number, default: 0 },
  agreementDate: { type: Date, default: Date.now },
  dueDate: { type: Date },
  documentsHeld: { type: String },
  outstandingAmount: { type: Number, default: 0 },
  releaseStatus: { type: String, enum: ['Active', 'Released'], default: 'Active' },
  releaseNotes: { type: String }
}, {
  timestamps: true
});

module.exports = mongoose.model('PaperFinance', paperFinanceSchema);
