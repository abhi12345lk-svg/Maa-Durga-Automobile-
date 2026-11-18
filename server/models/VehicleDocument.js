const mongoose = require('mongoose');

const vehicleDocumentSchema = new mongoose.Schema({
  docId:              { type: String, unique: true },
  vehicleId:          { type: String, required: true },
  vehicleName:        { type: String, default: '' },
  entity_type:        { type: String, default: 'VEHICLE' }, // VEHICLE | CUSTOMER | SALE
  entity_id:          { type: String },
  title:              { type: String, required: true },
  doc_type:           { type: String, default: 'RC' }, // RC | INSURANCE | PUC | FITNESS | NOC | CUSTOMER_KYC
  docNumber:          { type: String, default: '' },
  issueDate:          { type: String, default: '' },
  expiryDate:         { type: String, default: '' },
  status:             { type: String, default: 'Valid' }, // Valid | Expiring Soon | Expired
  fileUrl:            { type: String, default: '' },
  fileSize:           { type: String, default: '1.2 MB' },
  uploadedAt:         { type: Date, default: Date.now }
}, { timestamps: true });

vehicleDocumentSchema.pre('save', function () {
  if (!this.docId) {
    this.docId = `DOC-${Date.now()}`;
  }
  if (!this.entity_id) {
    this.entity_id = this.vehicleId;
  }
});

module.exports = mongoose.model('VehicleDocument', vehicleDocumentSchema);
