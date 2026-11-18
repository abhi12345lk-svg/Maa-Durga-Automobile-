const mongoose = require('mongoose');

const checkpointSchema = new mongoose.Schema({
  rating:  { type: String, default: 'Good' }, // Good / Fair / Poor / N/A
  notes:   { type: String, default: '' }
}, { _id: false });

const vehicleInspectionSchema = new mongoose.Schema({
  inspectionNo:  { type: String, unique: true },

  // Vehicle reference (flexible — string vehicleId from frontend)
  vehicleId:     { type: String },
  vehicleName:   { type: String },
  vin:           { type: String },

  // Sale link (optional)
  saleId:        { type: String },
  invoiceNo:     { type: String },
  customerName:  { type: String, default: 'Showroom Stock' },

  inspectorName: { type: String },
  inspectionDate:{ type: Date, default: Date.now },

  // 13 Point Checklist
  engine:        { type: String, default: 'Good' },
  gearbox:       { type: String, default: 'Good' },
  body:          { type: String, default: 'Good' },
  interior:      { type: String, default: 'Good' },
  tyres:         { type: String, default: 'Good' },
  battery:       { type: String, default: 'Good' },
  ac:            { type: String, default: 'Good' },
  electrical:    { type: String, default: 'Good' },
  suspension:    { type: String, default: 'Good' },
  brakes:        { type: String, default: 'Good' },
  accidentHistory: { type: String, default: 'None' },
  estimatedRepairCost: { type: Number, default: 0 },

  // Accessories
  toolkitProvided: { type: Boolean, default: true },
  keysProvided:  { type: Number, default: 2 },

  // Overall
  overallStatus: {
    type: String,
    enum: ['READY_FOR_SALE', 'UNDER_REPAIR', 'PENDING', 'FAILED'],
    default: 'READY_FOR_SALE'
  },
  status:        { type: String, enum: ['Passed', 'Failed', 'Pending'], default: 'Passed' },
  remarks:       { type: String }

}, { timestamps: true });

// Auto-generate inspectionNo before save
vehicleInspectionSchema.pre('save', function () {
  if (!this.inspectionNo) {
    this.inspectionNo = `PDI-${Date.now()}`;
  }
  // Auto-set status from overallStatus
  if (this.overallStatus === 'READY_FOR_SALE') this.status = 'Passed';
  else if (this.overallStatus === 'UNDER_REPAIR') this.status = 'Failed';
});

module.exports = mongoose.model('VehicleInspection', vehicleInspectionSchema);