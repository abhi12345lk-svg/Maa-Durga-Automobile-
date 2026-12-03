const mongoose = require('mongoose');

const ownershipTransferSchema = new mongoose.Schema({
  transferId:           { type: String, required: true, unique: true },
  vehicleId:            { type: String, default: '' },
  vehicleName:          { type: String, default: '' },
  registrationNumber:   { type: String, required: true, uppercase: true, trim: true },
  
  currentOwner:         { type: String, required: true, trim: true }, // Seller / Previous Owner
  newOwner:             { type: String, required: true, trim: true }, // Buyer / Dealership
  
  buyerPhone:           { type: String, default: '' },
  sellerPhone:          { type: String, default: '' },
  
  rtoOffice:            { type: String, default: 'Raipur RTO (CG-04)' },
  applicationNo:        { type: String, default: '' },
  
  documentsSentToRTO:   { type: String, default: 'Original RC, Form 29, Form 30, Buyer Aadhaar, Seller NOC' },
  documentsPending:     { type: String, default: 'None' },
  
  // Parivahan Vahan 4.0 OTP Verification
  sellerOtp:            { type: String, default: '' },
  buyerOtp:             { type: String, default: '' },
  sellerOtpStatus:      { type: String, enum: ['Pending', 'Verified', 'Exempted'], default: 'Pending' },
  buyerOtpStatus:       { type: String, enum: ['Pending', 'Verified', 'Exempted'], default: 'Pending' },
  sellerOtpDate:        { type: Date },
  buyerOtpDate:         { type: Date },
  
  rtoSubmissionDate:    { type: Date, default: Date.now },
  expectedCompletionDate: { type: Date },
  completedDate:        { type: Date },
  
  transferStatus: { 
    type: String, 
    enum: ['Pending', 'In Process', 'Completed', 'Rejected'], 
    default: 'Pending' 
  },
  status: { type: String, default: 'Pending' }, // alias for compatibility
  
  agentName:            { type: String, default: '' },
  agentFee:             { type: Number, default: 0 },
  rtoGovtFee:           { type: Number, default: 0 },
  
  remarks:              { type: String, default: '' },
  documents: [{
    title: { type: String },
    docType: { type: String },
    docUrl: { type: String },
    uploadedAt: { type: Date, default: Date.now }
  }],
  
  linkedVehicleId:      { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' },
  linkedSaleId:         { type: String, default: '' }
}, { timestamps: true, strict: false });

ownershipTransferSchema.pre('validate', function() {
  if (!this.currentOwner) {
    this.currentOwner = this.previousOwner || this.sellerName || 'Previous Owner';
  }
  if (!this.newOwner) {
    this.newOwner = this.buyerName || this.customerName || 'New Owner';
  }
  if (!this.sellerPhone && this.previousOwnerPhone) {
    this.sellerPhone = this.previousOwnerPhone;
  }
  if (!this.buyerPhone && this.newOwnerPhone) {
    this.buyerPhone = this.newOwnerPhone;
  }
});

ownershipTransferSchema.pre('save', function () {
  if (this.transferStatus && !this.status) this.status = this.transferStatus;
  if (this.status && !this.transferStatus) this.transferStatus = this.status;
});

module.exports = mongoose.model('OwnershipTransfer', ownershipTransferSchema);
