const mongoose = require('mongoose');

const appSettingSchema = new mongoose.Schema({
  dealershipName:   { type: String, default: 'Maa Durga Auto' },
  tagline:          { type: String, default: 'Authorized Automobile Dealership, Service & Genuine Spare Parts — Raipur (C.G.)' },
  logoUrl:          { type: String, default: '' },
  gstNumber:        { type: String, default: '' },
  cinNumber:        { type: String, default: '' },
  panNumber:        { type: String, default: '' },
  contactEmail:     { type: String, default: 'contact@maadurgaautoraipur.in' },
  contactPhone:     { type: String, default: '' },
  address:          { type: String, default: 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009' },
  defaultGstRate:   { type: Number, default: 28 },
  serviceGstRate:   { type: Number, default: 18 },
  currency:         { type: String, default: 'INR' },
  termsAndConditions: { type: String, default: 'All vehicle deliveries subject to clearance of full invoice amount and RTO registration.' }
}, { timestamps: true, strict: false });

module.exports = mongoose.model('AppSetting', appSettingSchema);
