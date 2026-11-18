const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
  vehicleId:          { type: String, required: true, unique: true },
  registrationNumber: { type: String, required: true },
  make:               { type: String, required: true },
  model:              { type: String, required: true },
  variant:            { type: String },
  year:               { type: Number },
  color:              { type: String },
  fuel:               { type: String, enum: ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid', 'Other'] },
  transmission:       { type: String, enum: ['Manual', 'Automatic', 'AMT', 'CVT', 'DCT'] },
  bodyType:           { type: String },
  category:           { type: String },
  km:                 { type: Number, default: 0 },
  ownerCount:         { type: Number, default: 1 },
  vin:                { type: String },

  // Costing Fields
  purchaseCost:       { type: Number, default: 0 },
  repairCost:         { type: Number, default: 0 },
  partsCost:          { type: Number, default: 0 },
  labourCost:         { type: Number, default: 0 },
  documentationCost:  { type: Number, default: 0 },
  transportationCost: { type: Number, default: 0 },
  otherCost:          { type: Number, default: 0 },
  totalCost:          { type: Number, default: 0 },
  sellingPrice:       { type: Number, default: 0 },
  profit:             { type: Number, default: 0 },

  // Lifecycle Status — matches frontend expectations
  status: {
    type: String,
    enum: ['Available', 'Reserved', 'Sold', 'Under Repair', 'PDI Pending', 'In Transit', 'PURCHASED', 'INSPECTION_PENDING', 'UNDER_REPAIR', 'READY_FOR_SALE', 'SOLD'],
    default: 'Available'
  },

  currentCustomer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  notes:           { type: String },
  images:          [{ type: String }],

}, { timestamps: true });

module.exports = mongoose.model('Vehicle', vehicleSchema);
