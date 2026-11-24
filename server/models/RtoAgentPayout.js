const mongoose = require('mongoose');

const rtoAgentPayoutSchema = new mongoose.Schema({
  payoutId:       { type: String, required: true, unique: true },
  agentName:      { type: String, required: true, trim: true },
  agentPhone:     { type: String, default: '' },
  payoutDate:     { type: Date, default: Date.now },
  amountPaid:     { type: Number, required: true, min: 0 },
  paymentMode:    { type: String, enum: ['Cash', 'UPI / Online', 'Bank Transfer', 'Cheque'], default: 'Cash' },
  totalFiles:     { type: Number, default: 1 },
  vehicleRegNos:  [{ type: String, uppercase: true, trim: true }],
  serviceType:    { type: String, default: 'Ownership Transfer & RTO Works' },
  receiptNo:      { type: String, default: '' },
  notes:          { type: String, default: '' },
  status:         { type: String, enum: ['Completed', 'Advance Paid', 'Pending Adjustment'], default: 'Completed' },
  createdBy:      { type: String, default: 'Admin' }
}, { timestamps: true });

module.exports = mongoose.model('RtoAgentPayout', rtoAgentPayoutSchema);
