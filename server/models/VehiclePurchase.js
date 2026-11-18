const mongoose = require('mongoose');

const vehiclePurchaseSchema = new mongoose.Schema({
  purchaseId:         { type: String, required: true, unique: true },
  purchase_date:      { type: Date, default: Date.now },
  seller_name:        { type: String, required: true },
  seller_phone:       { type: String },
  seller_type:        { type: String, default: 'Individual' },
  purchase_source:    { type: String, default: 'Direct Walk-In' },

  // Vehicle Details
  make:               { type: String, required: true },
  model:              { type: String, required: true },
  variant:            { type: String },
  year:               { type: Number },
  fuel:               { type: String, default: 'Petrol' },
  registration_no:    { type: String },
  odometer_km:        { type: Number, default: 0 },
  vin:                { type: String },

  // Financial
  purchase_cost:      { type: Number, required: true },
  amount_paid:        { type: Number, default: 0 },
  due_amount:         { type: Number, default: 0 },
  payment_mode:       { type: String, default: 'Cash' },

  // Docs & Notes
  documents_received: { type: String },
  remarks:            { type: String },

  status:             { type: String, enum: ['Pending', 'Completed', 'Partial'], default: 'Completed' },

  // Optional link to Vehicle in fleet
  linkedVehicleId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' }
}, { timestamps: true });

vehiclePurchaseSchema.pre('save', function () {
  this.due_amount = Math.max(0, (this.purchase_cost || 0) - (this.amount_paid || 0));
  if (this.due_amount === 0) this.status = 'Completed';
  else if (this.amount_paid > 0) this.status = 'Partial';
  else this.status = 'Pending';
});

module.exports = mongoose.model('VehiclePurchase', vehiclePurchaseSchema);
