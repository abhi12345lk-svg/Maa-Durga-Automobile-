const mongoose = require('mongoose');

const financeAccountSchema = new mongoose.Schema({
  financeId:          { type: String },
  customerId:         { type: mongoose.Schema.Types.Mixed },
  customerName:       { type: String },
  vehicleId:          { type: mongoose.Schema.Types.Mixed },
  vehicleName:        { type: String },
  financeType:        { type: String, default: 'IN_HOUSE' },
  principal:          { type: Number, default: 0 },
  loanAmount:         { type: Number, default: 0 },
  disbursedAmount:    { type: Number, default: 0 },
  interestRate:       { type: Number, default: 0 },
  interest:           { type: Number, default: 0 },
  totalPayable:       { type: Number, default: 0 },
  tenure:             { type: Number, default: 12 },
  installment:        { type: Number, default: 0 },
  monthlyEmi:         { type: Number, default: 0 },
  paid:               { type: Number, default: 0 },
  paidAmount:         { type: Number, default: 0 },
  outstanding:        { type: Number, default: 0 },
  outstandingAmount:  { type: Number, default: 0 },
  nextDueDate:        { type: Date },
  status:             { type: String, default: 'ACTIVE' }
}, { timestamps: true, strict: false });

module.exports = mongoose.model('FinanceAccount', financeAccountSchema);
