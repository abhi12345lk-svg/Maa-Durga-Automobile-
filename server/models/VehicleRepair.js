const mongoose = require('mongoose');

const vehicleRepairSchema = new mongoose.Schema({
  repairId:            { type: String, required: true, unique: true },
  repairNumber:        { type: String },
  vehicleId:           { type: String, default: '' },
  registrationNumber:  { type: String, required: true, uppercase: true, trim: true },
  vehicleName:         { type: String, default: '' },
  
  customerId:          { type: String, default: '' },
  customerName:        { type: String, default: 'Showroom Stock Vehicle' },
  customerPhone:       { type: String, default: '' },
  
  repairDate:          { type: Date, default: Date.now },
  completionDate:      { type: Date },
  
  repairDescription:   { type: String, required: true, trim: true },
  complaint:           { type: String, default: '' },
  technicianName:      { type: String, default: 'Head Workshop Mechanic' },
  bayNumber:           { type: String, default: 'Bay 1' },
  
  // Spare Parts Used with inventory links
  sparePartsUsed: [{
    partId:      { type: String, required: true },
    sku:         { type: String, default: '' },
    partName:    { type: String, required: true },
    quantity:    { type: Number, required: true, min: 1 },
    unitCost:    { type: Number, required: true, default: 0 },
    sellingPrice:{ type: Number, default: 0 },
    totalCost:   { type: Number, required: true, default: 0 }
  }],
  
  partsCost:           { type: Number, default: 0 },
  labourCharges:       { type: Number, default: 0 },
  otherRepairExpenses: { type: Number, default: 0 },
  totalRepairCost:     { type: Number, default: 0 },
  
  repairStatus: {
    type: String,
    enum: ['Open', 'In Progress', 'Completed', 'Delivered', 'Cancelled'],
    default: 'In Progress'
  },
  status:              { type: String, default: 'In Progress' },
  
  // Repair Category & 1-Month Warranty Claim Tracking
  repairType: {
    type: String,
    enum: [
      'Pre-Delivery Refurbishment', 
      'General Service', 
      'Warranty Claim (After-Sale Complaint)', 
      'Accidental Repair'
    ],
    default: 'Pre-Delivery Refurbishment'
  },
  isWarrantyClaim:     { type: Boolean, default: false },
  warrantyClaimDetails: {
    saleId:                { type: String, default: '' },
    invoiceNo:             { type: String, default: '' },
    saleDate:              { type: Date },
    complaintReportedDate: { type: Date, default: Date.now },
    warrantyCovered:       { type: Boolean, default: true },
    costBorneBy:           { type: String, enum: ['Dealership (Full)', 'Customer', 'Shared'], default: 'Dealership (Full)' }
  },

  stockDeducted:       { type: Boolean, default: false }, // Prevents duplicate deductions
  paymentStatus:       { type: String, enum: ['Paid', 'Partial', 'Unpaid', 'Billed to Fleet', 'Free Under Warranty'], default: 'Billed to Fleet' },
  
  remarks:             { type: String, default: '' },
  linkedVehicleId:     { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' }
}, { timestamps: true, strict: false });

vehicleRepairSchema.pre('save', function () {
  if (this.repairStatus && !this.status) this.status = this.repairStatus;
  if (this.status && !this.repairStatus) this.repairStatus = this.status;

  // Auto calculate parts cost
  if (Array.isArray(this.sparePartsUsed) && this.sparePartsUsed.length > 0) {
    this.partsCost = this.sparePartsUsed.reduce((sum, p) => {
      const lineCost = Number(p.totalCost || (p.quantity * (p.unitCost || 0)));
      return sum + lineCost;
    }, 0);
  }

  // Total Repair Cost = Parts + Labour + Other
  this.totalRepairCost = Number(this.partsCost || 0) + 
    Number(this.labourCharges || 0) + 
    Number(this.otherRepairExpenses || 0);
});

module.exports = mongoose.model('VehicleRepair', vehicleRepairSchema);
