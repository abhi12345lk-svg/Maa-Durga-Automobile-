const mongoose = require('mongoose');

const vehiclePurchaseSchema = new mongoose.Schema({
  purchaseId:          { type: String, required: true, unique: true },
  vehicleId:           { type: String, default: '' }, // Unique Vehicle Code, e.g. MDA-VEH-0101
  
  // Seller Information
  sellerId:            { type: String, default: '' },
  sellerName:          { type: String, required: true, trim: true },
  seller_name:         { type: String }, // Legacy alias
  sellerPhone:         { type: String, default: '' },
  seller_phone:        { type: String }, // Legacy alias
  sellerAddress:       { type: String, default: '' },
  
  // Vehicle Information
  vehicleName:         { type: String, default: '' },
  registrationNumber:  { type: String, required: true, uppercase: true, trim: true },
  registration_no:     { type: String }, // Legacy alias
  make:                { type: String, default: '' },
  model:               { type: String, required: true, trim: true },
  variant:             { type: String, default: '' },
  year:                { type: Number, default: () => new Date().getFullYear() },
  fuel:                { type: String, default: 'Petrol' },
  odometer_km:         { type: Number, default: 0 },
  vin:                 { type: String, default: '' },
  chassisNo:           { type: String, default: '' },
  engineNo:            { type: String, default: '' },
  
  // Dates & Financials
  purchaseDate:        { type: Date, default: Date.now },
  purchase_date:       { type: Date }, // Legacy alias
  purchasePrice:       { type: Number, required: true, default: 0 },
  purchase_cost:       { type: Number }, // Legacy alias
  amountPaid:          { type: Number, default: 0 },
  amount_paid:         { type: Number }, // Legacy alias
  dueAmount:           { type: Number, default: 0 },
  paymentMode:         { type: String, default: 'Cash' },
  
  // Repair & Refurbishment Costing
  requiredRepairs:     { type: String, default: '' },
  requiredSpareParts:  { type: String, default: '' },
  estimatedRepairCost: { type: Number, default: 0 },
  actualRepairCost:    { type: Number, default: 0 },
  totalCost:           { type: Number, default: 0 }, // purchasePrice + actualRepairCost
  
  // Traffic Challan Tracking
  pendingChallanAmount: { type: Number, default: 0 },
  challanStatus:        { type: String, enum: ['None', 'Paid', 'Unpaid', 'Pending Verification'], default: 'None' },
  challanPaidBy:        { type: String, enum: ['Seller', 'Buyer', 'Business', 'Pending'], default: 'Pending' },
  challanNumber:        { type: String, default: '' },
  challanReceiptUrl:    { type: String, default: '' },
  
  // Document Management & Checklist
  documentsReceived:   { type: String, default: 'RC Smart Card, Signed Form 29/30' },
  documentsPending:    { type: String, default: 'None' },
  documents_received:  { type: String }, // Legacy alias
  rcPhotoUrl:          { type: String, default: '' },
  vehicleImages:       [{ type: String }], // Base64 or image URLs for car photos
  documents: [{
    title: { type: String },
    docType: { type: String },
    docUrl: { type: String },
    uploadedAt: { type: Date, default: Date.now }
  }],
  
  // Workflow Status
  status:              { type: String, enum: ['Pending', 'In Progress', 'Completed', 'Partial'], default: 'Completed' },
  remarks:             { type: String, default: '' },
  
  linkedVehicleId:     { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' }
}, { timestamps: true, strict: false });

vehiclePurchaseSchema.pre('save', function () {
  // Sync legacy aliases
  if (this.purchasePrice && !this.purchase_cost) this.purchase_cost = this.purchasePrice;
  if (this.purchase_cost && !this.purchasePrice) this.purchasePrice = this.purchase_cost;
  if (this.sellerName && !this.seller_name) this.seller_name = this.sellerName;
  if (this.seller_name && !this.sellerName) this.sellerName = this.seller_name;
  if (this.sellerPhone && !this.seller_phone) this.seller_phone = this.sellerPhone;
  if (this.seller_phone && !this.sellerPhone) this.sellerPhone = this.seller_phone;
  if (this.registrationNumber && !this.registration_no) this.registration_no = this.registrationNumber;
  if (this.registration_no && !this.registrationNumber) this.registrationNumber = this.registration_no;
  if (this.purchaseDate && !this.purchase_date) this.purchase_date = this.purchaseDate;
  if (this.amountPaid && !this.amount_paid) this.amount_paid = this.amountPaid;

  // Auto calculate total landed cost
  const baseCost = Number(this.purchasePrice || this.purchase_cost || 0);
  const repairCost = Number(this.actualRepairCost || this.estimatedRepairCost || 0);
  this.totalCost = baseCost + repairCost;
  
  const paid = Number(this.amountPaid || this.amount_paid || 0);
  this.dueAmount = Math.max(0, baseCost - paid);
  this.due_amount = this.dueAmount;
});

module.exports = mongoose.model('VehiclePurchase', vehiclePurchaseSchema);
