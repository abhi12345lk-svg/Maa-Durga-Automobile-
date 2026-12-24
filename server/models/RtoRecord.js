const mongoose = require('mongoose');

const rtoRecordSchema = new mongoose.Schema({
  rtoRecordId:                { type: String, required: true, unique: true },
  vehicleId:                  { type: String, default: '' },
  vehicleName:                { type: String, default: '' },
  registrationNumber:         { type: String, required: true, uppercase: true, trim: true },
  
  serviceType: {
    type: String,
    enum: [
      'PUC', 
      'Tax / Road Tax', 
      'Horse Power Addition',
      'Horse Power',
      'HP Termination', 
      'Ownership Transfer',
      'Name Correction', 
      'Aadhaar / Name Correction',
      'Address Correction', 
      'Challan', 
      'DRC', 
      'DRC (Duplicate RC)',
      'Seller to Transfer', 
      'Fitness Renewal',
      'NOC Issuance',
      'Other'
    ],
    required: true
  },
  
  applicationDate:            { type: Date, default: Date.now },
  documentSubmissionDetails:  { type: String, default: 'Submitted to RTO Office Raipur' },
  
  agentName:                  { type: String, default: 'Raipur RTO Associate' },
  amountPaidToAgent:          { type: Number, default: 0 },
  govtFee:                    { type: Number, default: 0 },
  totalCost:                  { type: Number, default: 0 },
  
  challanPaidBy:              { type: String, enum: ['Business', 'Seller', 'Buyer', 'Pending'], default: 'Business' },
  
  serviceStatus: {
    type: String,
    enum: ['Pending', 'In Process', 'Completed', 'Rejected'],
    default: 'Pending'
  },
  status:                     { type: String, default: 'Pending' },

  // Money the shop paid the agent, separate from whether the RTO file is finished.
  paymentStatus: {
    type: String,
    enum: ['Paid', 'Pending', 'In Process', 'Rejected', 'Refunded'],
    default: 'Pending'
  },
  dealerPaidAgentOn:          { type: Date },
  agentPaidRtoOn:             { type: Date },
  paymentMode:                { type: String, default: '' },
  transactionRef:             { type: String, default: '' },
  payoutId:                   { type: String, default: '' },
  
  challanNumber:              { type: String, default: '' },
  applicationNumber:          { type: String, default: '' },
  pucCertificateNo:           { type: String, default: '' },
  pucIssueDate:               { type: Date },
  pucExpiryDate:              { type: Date },
  completionDate:             { type: Date },
  clearedByDrc:               { type: String, default: '' },
  
  remarks:                    { type: String, default: '' },
  documents: [{
    title: { type: String },
    docType: { type: String },
    docUrl: { type: String },
    uploadedAt: { type: Date, default: Date.now }
  }],
  
  linkedVehicleId:            { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' }
}, { timestamps: true, strict: false });

rtoRecordSchema.pre('save', function () {
  if (this.serviceStatus && !this.status) this.status = this.serviceStatus;
  if (this.status && !this.serviceStatus) this.serviceStatus = this.status;
  this.totalCost = Number(this.amountPaidToAgent || 0) + Number(this.govtFee || 0);
});

module.exports = mongoose.model('RtoRecord', rtoRecordSchema);
