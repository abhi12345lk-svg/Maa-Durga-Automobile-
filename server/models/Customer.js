const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  customerId:    { type: String, required: true, unique: true },
  name:          { type: String, required: true },
  mobile:        { type: String, required: true },
  email:         { type: String },
  address:       { type: String },
  city:          { type: String },
  state:         { type: String },
  pincode:       { type: String },
  customerType:  { type: String, enum: ['INDIVIDUAL', 'CORPORATE', 'Individual', 'Corporate'], default: 'INDIVIDUAL' },
  panNo:         { type: String },
  aadharNo:      { type: String },
  gstNo:         { type: String },
  dob:           { type: String },
  notes:         { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Customer', customerSchema);
