const mongoose = require('mongoose');

const appSettingSchema = new mongoose.Schema({
  // Branding & Profile
  dealershipName:   { type: String, default: 'Maa Durga Auto' },
  showroomName:     { type: String, default: 'Maa Durga Auto' },
  tagline:          { type: String, default: 'Authorized Automobile Dealership, Service & Finance Center' },
  dealerLicense:    { type: String, default: '' },
  logoUrl:          { type: String, default: '' },
  operatingHours:   { type: String, default: 'Mon - Sat: 9:30 AM - 7:30 PM' },
  authorizedSignatory: { type: String, default: 'Authorized Signatory' },
  signatoryName:    { type: String, default: '' },

  // Contact & Location
  contactEmail:     { type: String, default: 'contact@maadurgaautoraipur.in' },
  email:            { type: String, default: 'contact@maadurgaautoraipur.in' },
  contactPhone:     { type: String, default: '' },
  phone:            { type: String, default: '' },
  address:          { type: String, default: 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009' },

  // GST & Tax
  gstNumber:        { type: String, default: '' },
  gstin:            { type: String, default: '' },
  panNumber:        { type: String, default: '' },
  cinNumber:        { type: String, default: '' },
  stateCode:        { type: String, default: '22' },
  stateName:        { type: String, default: 'Chhattisgarh' },
  defaultGstRate:   { type: Number, default: 18 },
  defaultTaxRate:   { type: Number, default: 18 },
  serviceGstRate:   { type: Number, default: 18 },
  cgstRate:         { type: Number, default: 9 },
  sgstRate:         { type: Number, default: 9 },
  cessRate:         { type: Number, default: 0 },
  currency:         { type: String, default: '₹' },

  // Bank & UPI
  bankName:         { type: String, default: '' },
  bankAccountNo:    { type: String, default: '' },
  bankIfsc:         { type: String, default: '' },
  bankBranch:       { type: String, default: '' },
  upiId:            { type: String, default: '' },

  // Document Prefixes & Terms
  invoicePrefix:    { type: String, default: 'MDA-INV' },
  quotationPrefix:  { type: String, default: 'MDA-QUOT' },
  estimatePrefix:   { type: String, default: 'MDA-EST' },
  receiptPrefix:    { type: String, default: 'MDA-REC' },
  quotationValidityDays: { type: Number, default: 30 },
  termsAndConditions: { type: String, default: 'All vehicle deliveries subject to clearance of full invoice amount and RTO registration.' },
  invoiceTerms:     { type: String, default: 'All sales are final upon delivery. Subject to Raipur (C.G.) jurisdiction only.' },
  quotationTerms:   { type: String, default: 'Prices valid for validity period from quote date. Subject to stock availability.' },

  // Dealership Finance, Cash Loan & Late Fee Policy Defaults (Modules 2 & 3)
  financeProcessingFeePercent: { type: Number, default: 10 },
  loanProcessingFeePercent:    { type: Number, default: 0 },
  defaultMonthlyInterestRate:  { type: Number, default: 2 },
  defaultFinanceTenure:        { type: Number, default: 10 },
  defaultLoanTenure:           { type: Number, default: 6 },
  defaultGraceDays:            { type: Number, default: 7 },
  defaultLateFeePerMonth:      { type: Number, default: 200 },
  defaultFinanceProvider:      { type: String, default: 'HDFC Bank Auto Finance' },
  defaultLoanDeskName:         { type: String, default: 'Maa Durga Cash Finance Desk' }
}, { timestamps: true, strict: false });

module.exports = mongoose.model('AppSetting', appSettingSchema);
