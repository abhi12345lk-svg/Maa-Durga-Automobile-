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
  model:               { type: String, trim: true, default: function() { return this.vehicleName || 'Automobile'; } },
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
  challanStatus:        { type: String, default: 'None' },
  challanPaidBy:        { type: String, default: 'Pending' },
  challanNumber:        { type: String, default: '' },
  challanReceiptUrl:    { type: String, default: '' },
  
  // Document Management & Checklist
  documentsReceived:   { type: mongoose.Schema.Types.Mixed, default: 'RC Smart Card, Signed Form 29/30', set: (v) => Array.isArray(v) ? v.join(', ') : v },
  documentsPending:    { type: mongoose.Schema.Types.Mixed, default: 'None', set: (v) => Array.isArray(v) ? v.join(', ') : v },
  documents_received:  { type: String }, // Legacy alias
  rcPhotoUrl:          { type: String, default: '' },
  vehicleImages:       [{ type: String }], // Base64 or image URLs for car photos
  documents: [{
    title: { type: String },
    docType: { type: String },
    docUrl: { type: String },
    uploadedAt: { type: Date, default: Date.now }
  }],
  // One row per paper: in hand or still pending, with its own photo.
  paperFiles: [{
    key: { type: String, default: '' },
    label: { type: String, default: '' },
    status: { type: String, enum: ['Received', 'Pending'], default: 'Pending' },
    photo: { type: String, default: '' },
    note: { type: String, default: '' }
  }],
  
  // Workflow Status
  status:              { type: String, enum: ['Pending', 'In Progress', 'Completed', 'Partial', 'Cancelled'], default: 'Completed' },
  cancellationDate:    { type: Date },
  cancelledBy:         { type: String, default: '' },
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
  if (this.amountPaid !== undefined) this.amount_paid = this.amountPaid;

  // Auto calculate total landed cost
  const baseCost = Number(this.purchasePrice || this.purchase_cost || 0);
  const actRep = Number(this.actualRepairCost || 0);
  const estRep = Number(this.estimatedRepairCost || 0);
  const repairCost = actRep > 0 ? actRep : estRep;

  const s = String(this.challanPaidBy || '').trim().toLowerCase();
  const isDealershipChallan = s === 'dealership (extra out of pocket)' ||
                              s === 'business' ||
                              s === 'dealership' ||
                              s === 'business paid' ||
                              s === 'dealership paid';
  const challanCost = (isDealershipChallan && Number(this.pendingChallanAmount) > 0) ? Number(this.pendingChallanAmount) : 0;

  this.totalCost = baseCost + repairCost + challanCost;
  
  const paid = (this.amountPaid !== undefined && this.amountPaid !== null) ? Number(this.amountPaid) : Number(this.amount_paid || 0);
  this.dueAmount = Math.max(0, baseCost - paid);
  this.due_amount = this.dueAmount;
});

module.exports = mongoose.model('VehiclePurchase', vehiclePurchaseSchema);
