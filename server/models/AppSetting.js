const mongoose = require('mongoose');

const appSettingSchema = new mongoose.Schema({
  dealershipName:   { type: String, default: 'Maa Durga Automobile' },
  tagline:          { type: String, default: 'Authorized Multi-Brand Dealership & Service Center' },
  gstNumber:        { type: String, default: '' },
  cinNumber:        { type: String, default: '' },
  panNumber:        { type: String, default: '' },
  contactEmail:     { type: String, default: 'contact@maadurgaautomobile.in' },
  contactPhone:     { type: String, default: '+91 98200 12345' },
  address:          { type: String, default: 'Plot 42, Automobile Hub, Mumbai, MH - 400001' },
  defaultGstRate:   { type: Number, default: 28 },
  serviceGstRate:   { type: Number, default: 18 },
  currency:         { type: String, default: 'INR' },
  termsAndConditions: { type: String, default: 'All vehicle deliveries subject to clearance of full invoice amount and RTO registration.' }
}, { timestamps: true });

module.exports = mongoose.model('AppSetting', appSettingSchema);
