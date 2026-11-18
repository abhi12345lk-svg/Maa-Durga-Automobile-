const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  partId: { type: String, required: true, unique: true },
  partNo: { type: String },
  partName: { type: String },
  name: { type: String },
  partNumber: { type: String },
  category: { type: String },
  compatibleModel: { type: String },
  stock: { type: Number, default: 0 },
  currentStock: { type: Number, default: 0 },
  minStock: { type: Number, default: 3 },
  minimumStock: { type: Number, default: 5 },
  unitCost: { type: Number, default: 0 },
  purchasePrice: { type: Number, default: 0 },
  sellingPrice: { type: Number, default: 0 },
  supplier: { type: String },
  location: { type: String },
  notes: { type: String }
}, { timestamps: true });
module.exports = mongoose.model('Part', schema);