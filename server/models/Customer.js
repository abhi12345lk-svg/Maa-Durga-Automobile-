const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  customerId:      { type: String, required: true, unique: true },
  name:            { type: String, required: true, trim: true },
  mobile:          { type: String, required: true, trim: true },
  alternateNumber: { type: String, trim: true, default: '' },
  email:           { type: String, trim: true, default: '' },
  address:         { type: String, default: '' },
  city:            { type: String, default: 'Raipur' },
  state:           { type: String, default: 'Chhattisgarh' },
  pincode:         { type: String, default: '492001' },
  
  // Distinguishes Customer (Buyer), Seller (Supplier of vehicle), or Both
  partyType:       { type: String, enum: ['CUSTOMER', 'SELLER', 'BOTH'], default: 'CUSTOMER' },
  customerType:    { type: String, default: 'INDIVIDUAL' },
  
  panNo:           { type: String, default: '' },
  aadharNo:        { type: String, default: '' },
  gstNo:           { type: String, default: '' },
  
  // Document attachments
  documents: [{
    title: { type: String },
    docType: { type: String },
    docUrl: { type: String },
    uploadedAt: { type: Date, default: Date.now }
  }],
  
  remarks:         { type: String, default: '' },
  notes:           { type: String, default: '' },
  
  // History references
  purchasedVehicles: [{ type: String }],
  soldVehicles:      [{ type: String }]
}, { timestamps: true, strict: false });

module.exports = mongoose.model('Customer', customerSchema);
