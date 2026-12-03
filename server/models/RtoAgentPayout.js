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
  vehicleBreakdowns: [{
    registrationNumber: { type: String, uppercase: true, trim: true, required: true },
    serviceType:        { type: String, default: '' },
    amount:             { type: Number, default: 0, min: 0 },
    pucFee:             { type: Number, default: 0, min: 0 },
    taxFee:             { type: Number, default: 0, min: 0 },
    otherFee:           { type: Number, default: 0, min: 0 },
    total:              { type: Number, default: 0, min: 0 },
    agentPaidRtoOn:     { type: Date },
    challanNumber:      { type: String, default: '' },
    challanPhoto:       { type: String, default: '' }
  }],
  breakdownTotal: { type: Number, default: 0, min: 0 },
  serviceType:    { type: String, default: 'Ownership Transfer & RTO Works' },
  receiptNo:      { type: String, default: '' },
  notes:          { type: String, default: '' },
  status:         { type: String, enum: ['Completed', 'Advance Paid', 'Pending Adjustment'], default: 'Completed' },
  createdBy:      { type: String, default: 'Admin' }
}, { timestamps: true });

module.exports = mongoose.model('RtoAgentPayout', rtoAgentPayoutSchema);
