const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema({
  vendorId:       { type: String, unique: true },
  companyName:    { type: String, required: true },
  category:       { type: String, default: 'OEM Manufacturer' },
  contactPerson:  { type: String, default: '' },
  phone:          { type: String, default: '' },
  email:          { type: String, default: '' },
  address:        { type: String, default: '' },
  gstNumber:      { type: String, default: '' },
  paymentTerms:   { type: String, default: 'Net 30' },
  status:         { type: String, default: 'Active' },
  balanceDue:     { type: Number, default: 0 }
}, { timestamps: true });

vendorSchema.pre('save', function () {
  if (!this.vendorId) {
    this.vendorId = `VND-${Date.now()}`;
  }
});

module.exports = mongoose.model('Vendor', vendorSchema);
