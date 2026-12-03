const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
  vehicleId:          { type: String, required: true, unique: true },
  registrationNumber: { type: String, required: true },
  make:               { type: String, required: true },
  brand:              { type: String },
  model:              { type: String, required: true },
  variant:            { type: String, default: '' },
  year:               { type: Number, default: () => new Date().getFullYear() },
  color:              { type: String, default: '' },
  fuel:               { type: String, default: 'Petrol' },
  transmission:       { type: String, default: 'Manual' },
  bodyType:           { type: String, default: '' },
  category:           { type: String, default: 'Two-Wheeler' },
  engine:             { type: String, default: '' },
  horsepower:         { type: Number, default: 0 },
  mileage:            { type: Number, default: 0 },
  km:                 { type: Number, default: 0 },
  ownerCount:         { type: Number, default: 1 },
  vin:                { type: String, default: '' },
  stock:              { type: Number, default: 1 },
  stock_quantity:     { type: Number, default: 1 },

  // Costing Fields
  purchaseCost:       { type: Number, default: 0 },
  repairCost:         { type: Number, default: 0 },
  challanCost:        { type: Number, default: 0 },
  partsCost:          { type: Number, default: 0 },
  labourCost:         { type: Number, default: 0 },
  documentationCost:  { type: Number, default: 0 },
  rtoCost:            { type: Number, default: 0 },
  transportationCost: { type: Number, default: 0 },
  otherCost:          { type: Number, default: 0 },
  warrantyCost:       { type: Number, default: 0 },
  totalCost:          { type: Number, default: 0 },
  targetMargin:       { type: Number, default: 10 },
  sellingPrice:       { type: Number, default: 0 },
  price:              { type: Number, default: 0 },
  profit:             { type: Number, default: 0 },

  // Lifecycle Status
  status: {
    type: String,
    default: 'Available'
  },
  lifecycle_stage: {
    type: String,
    default: 'READY_FOR_SALE'
  },

  currentCustomer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  // Seller / Procurement Source Information
  sellerName:         { type: String, default: '' },
  seller_name:        { type: String, default: '' },
  sellerPhone:        { type: String, default: '' },
  seller_phone:       { type: String, default: '' },
  sellerAddress:      { type: String, default: '' },
  rcPhotoUrl:         { type: String, default: '' },
  registration_no:    { type: String },
  expected_profit:    { type: Number, default: 0 },
  notes:           { type: String, default: '' },
  image_url:       { type: String, default: '' },
  images:          [{ type: String }]
}, { timestamps: true, strict: false });

module.exports = mongoose.model('Vehicle', vehicleSchema);
