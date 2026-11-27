const mongoose = require('mongoose');

const vehicleRepairSchema = new mongoose.Schema({
  repairId:            { type: String, required: true, unique: true },
  repairNumber:        { type: String },
  jobCardNumber:       { type: String },
  jobCardId:           { type: String },
  ticketNo:            { type: String },
  ticket_number:       { type: String },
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
    totalCost:   { type: Number, required: true, default: 0 },
    restored:    { type: Boolean, default: false },
    restoredQty: { type: Number, default: 0 },
    restoredAt:  { type: Date }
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
  
  // Workflow Classification (Phase 3C.3)
  workflowType: {
    type: String,
    enum: [
      'PRE_DELIVERY_REFURBISHMENT',
      'CUSTOMER_WORKSHOP',
      'WARRANTY_CLAIM',
      'AMBIGUOUS_REVIEW_REQUIRED'
    ],
    default: 'PRE_DELIVERY_REFURBISHMENT',
    index: true
  },
  reviewRequired:      { type: Boolean, default: false },
  reviewReason:        { type: String, default: '' },

  // Estimated Costs (Separated from Actual Incurred Costs)
  estimatedPartsCost:     { type: Number, default: 0 },
  estimatedLabourCharges: { type: Number, default: 0 },
  estimatedTotalCost:     { type: Number, default: 0 },

  // Goodwill Repairs (Admin Authorized)
  isGoodwill:          { type: Boolean, default: false },
  goodwillAuthorizedBy:{ type: String, default: '' },
  goodwillReason:      { type: String, default: '' },

  // Repair Category & 1-Month Warranty Claim Tracking
  repairType: {
    type: String,
    enum: [
      'Pre-Delivery Refurbishment', 
      'General Service', 
      'Warranty Claim (After-Sale Complaint)', 
      'Accidental Repair',
      'Other / Review Required'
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
  stockRestored:       { type: Boolean, default: false }, // Prevents duplicate restorations
  costReconciled:      { type: Boolean, default: false }, // Tracks vehicle landed cost reconciliation
  costReconciledAt:    { type: Date },
  warrantyReversed:    { type: Boolean, default: false }, // Tracks warranty claim reversal completion
  warrantyReversedAt:  { type: Date },
  cancelledAt:         { type: Date },
  cancelledBy:         { type: String, default: '' },
  cancellationReason:  { type: String, default: '' },
  cancellationOpId:    { type: String, default: '' },

  // Mutual exclusion lock & lease recovery
  isLocked:            { type: Boolean, default: false },
  lockToken:           { type: String, default: null },
  lockAction:          { type: String, default: '' },
  lockAcquiredAt:      { type: Date },
  lockExpiresAt:       { type: Date },
  lockHeartbeatAt:     { type: Date },
  lastAppliedEditOpId: { type: String, default: '' },
  pendingEdit:         { type: mongoose.Schema.Types.Mixed },

  paymentStatus:       { type: String, enum: ['Paid', 'Partial', 'Unpaid', 'Billed to Fleet', 'Free Under Warranty', 'Goodwill Free Repair'], default: 'Billed to Fleet' },
  amountPaid:          { type: Number, default: 0 },
  paymentMode:         { type: String, default: 'Cash' },
  paymentRef:          { type: String, default: '' },
  financialSynced:     { type: Boolean, default: false },
  financialSyncedAt:   { type: Date },
  
  remarks:             { type: String, default: '' },
  linkedVehicleId:     { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' }
}, { timestamps: true, strict: false });

vehicleRepairSchema.pre('save', function () {
  if (this.repairStatus && !this.status) this.status = this.repairStatus;
  if (this.status && !this.repairStatus) this.repairStatus = this.status;

  // Synchronize legacy aliases for full backward compatibility
  if (!this.jobCardNumber && this.repairId) this.jobCardNumber = this.repairId;
  if (!this.repairNumber && this.repairId) this.repairNumber = this.repairId;
  if (!this.ticketNo && this.repairId) this.ticketNo = this.repairId;
  if (!this.ticket_number && this.repairId) this.ticket_number = this.repairId;

  // Workflow classification bidirectional synchronization
  if (this.isWarrantyClaim || this.repairType === 'Warranty Claim (After-Sale Complaint)' || this.workflowType === 'WARRANTY_CLAIM') {
    this.workflowType = 'WARRANTY_CLAIM';
    this.repairType = 'Warranty Claim (After-Sale Complaint)';
    this.isWarrantyClaim = true;
    if (!this.paymentStatus || this.paymentStatus === 'Billed to Fleet') {
      this.paymentStatus = 'Free Under Warranty';
    }
  } else if (this.workflowType === 'PRE_DELIVERY_REFURBISHMENT' || this.repairType === 'Pre-Delivery Refurbishment') {
    this.workflowType = 'PRE_DELIVERY_REFURBISHMENT';
    this.repairType = 'Pre-Delivery Refurbishment';
    this.isWarrantyClaim = false;
    if (!this.paymentStatus) {
      this.paymentStatus = 'Billed to Fleet';
    }
  } else if (this.workflowType === 'CUSTOMER_WORKSHOP' || this.repairType === 'General Service' || this.repairType === 'Accidental Repair') {
    this.workflowType = 'CUSTOMER_WORKSHOP';
    if (!this.repairType || this.repairType === 'Pre-Delivery Refurbishment') {
      this.repairType = 'General Service';
    }
    this.isWarrantyClaim = false;
  } else if (this.workflowType === 'AMBIGUOUS_REVIEW_REQUIRED') {
    this.reviewRequired = true;
  }

  if (this.isGoodwill) {
    this.paymentStatus = 'Goodwill Free Repair';
    this.amountPaid = 0;
  }

  // Calculate estimated total if components provided
  if (!this.estimatedTotalCost && (this.estimatedPartsCost || this.estimatedLabourCharges)) {
    this.estimatedTotalCost = Number(this.estimatedPartsCost || 0) + Number(this.estimatedLabourCharges || 0);
  }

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

  // Sync legacy total and cost aliases
  this.totalBill = this.totalRepairCost;
  this.total_amount = this.totalRepairCost;
  this.labourCost = Number(this.labourCharges || 0);
  this.totalPartsCost = Number(this.partsCost || 0);
});

module.exports = mongoose.model('VehicleRepair', vehicleRepairSchema);
