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
  
  quantity:      { type: Number, default: 0 },
  stock:         { type: Number, default: 0 }, // Legacy alias
  currentStock:  { type: Number, default: 0 }, // Legacy alias
  
  minStock:      { type: Number, default: 3 },
  minimumStock:  { type: Number, default: 3 },
  
  purchasePrice: { type: Number, default: 0 },
  unitCost:      { type: Number, default: 0 },
  sellingPrice:  { type: Number, default: 0 },
  
  supplier:      { type: String, default: 'Local Auto Distributor Raipur' },
  supplierPhone: { type: String, default: '' },
  location:      { type: String, default: 'Bay A1' },
  
  // Stock audit trail
  stockMovements: [{
    type:          { type: String, enum: ['IN', 'OUT'], required: true },
    quantity:      { type: Number, required: true },
    reason:        { type: String, default: 'Inventory Adjustment' },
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
