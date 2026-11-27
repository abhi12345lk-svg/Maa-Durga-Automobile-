const mongoose = require('mongoose');

const partSchema = new mongoose.Schema({
  partId:        { type: String, required: true, unique: true },
  partName:      { type: String, required: true, trim: true },
  name:          { type: String }, // Legacy alias
  sku:           { type: String, default: '' },
  partNo:        { type: String, default: '' },
  partCode:      { type: String, default: '' },
  
  category:      { type: String, default: 'General Spares' },
  compatibleModel: { type: String, default: 'Universal' },
  
  quantity:      { type: Number, default: 0, min: [0, 'Quantity cannot be negative'] },
  stock:         { type: Number, default: 0, min: [0, 'Stock cannot be negative'] }, // Legacy alias
  currentStock:  { type: Number, default: 0, min: [0, 'Current stock cannot be negative'] }, // Legacy alias
  
  minStock:      { type: Number, default: 3, min: [0, 'Minimum stock cannot be negative'] },
  minimumStock:  { type: Number, default: 3, min: [0, 'Minimum stock cannot be negative'] },
  
  purchasePrice: { type: Number, default: 0, min: [0, 'Purchase price cannot be negative'] },
  unitCost:      { type: Number, default: 0, min: [0, 'Unit cost cannot be negative'] },
  sellingPrice:  { type: Number, default: 0, min: [0, 'Selling price cannot be negative'] },
  
  isActive:      { type: Boolean, default: true, index: true },
  archivedAt:    { type: Date },
  archivedBy:    { type: String, default: '' },
  
  supplier:      { type: String, default: 'Local Auto Distributor Raipur' },
  supplierPhone: { type: String, default: '' },
  location:      { type: String, default: 'Bay A1' },
  
  // Stock audit trail
  stockMovements: [{
    type:          { type: String, enum: ['IN', 'OUT'], required: true },
    quantity:      { type: Number, required: true },
    reason:        { type: String, default: 'Inventory Adjustment' },
    opId:          { type: String, default: '', index: true },
    vehicleId:     { type: String, default: '' },
    vehicleRegNo:  { type: String, default: '' },
    supplier:      { type: String, default: '' },
    date:          { type: Date, default: Date.now },
    loggedBy:      { type: String, default: 'Admin' }
  }],
  
  // Vehicle usage breakdown
  vehicleUsage: [{
    vehicleId:     { type: String, default: '' },
    vehicleRegNo:  { type: String, default: '' },
    quantity:      { type: Number, default: 1 },
    usedAt:        { type: Date, default: Date.now },
    jobCardNo:     { type: String, default: '' }
  }],
  
  notes:         { type: String, default: '' }
}, { timestamps: true, strict: false });

partSchema.pre('save', function () {
  if (this.partName && !this.name) this.name = this.partName;
  if (this.name && !this.partName) this.partName = this.name;
  if (this.sku && !this.partNo) this.partNo = this.sku;
  if (this.partNo && !this.sku) this.sku = this.partNo;
  
  // Normalize quantity
  if (this.quantity !== undefined && this.stock === undefined) this.stock = this.quantity;
  if (this.stock !== undefined && this.quantity === undefined) this.quantity = this.stock;
  if (this.quantity !== undefined) this.currentStock = this.quantity;
  
  if (this.purchasePrice && !this.unitCost) this.unitCost = this.purchasePrice;
  if (this.unitCost && !this.purchasePrice) this.purchasePrice = this.unitCost;
});

module.exports = mongoose.model('Part', partSchema);
