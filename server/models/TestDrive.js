const mongoose = require('mongoose');

const testDriveSchema = new mongoose.Schema({
  testDriveId:        { type: String, unique: true },
  customerName:       { type: String, required: true },
  customerPhone:      { type: String, default: '' },
  vehicleId:          { type: String },
  vehicleName:        { type: String, default: '' },
  executiveName:      { type: String, default: 'Sales Executive' },
  scheduledDate:      { type: String, default: () => new Date().toISOString().split('T')[0] },
  timeSlot:           { type: String, default: '11:00 AM' },
  drivingLicenseNo:   { type: String, default: '' },
  status:             { type: String, default: 'Scheduled' }, // Scheduled | Completed | Cancelled
  feedback:           { type: String, default: '' },
  rating:             { type: Number, default: 5 }
}, { timestamps: true });

testDriveSchema.pre('save', function () {
  if (!this.testDriveId) {
    this.testDriveId = `TD-${Date.now()}`;
  }
});

module.exports = mongoose.model('TestDrive', testDriveSchema);
