const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  appointmentId:  { type: String, unique: true },
  customerName:   { type: String, required: true },
  customerPhone:  { type: String, default: '' },
  vehicleModel:   { type: String, default: '' },
  vin:            { type: String, default: '' },
  preferredDate:  { type: String, default: () => new Date().toISOString().split('T')[0] },
  timeSlot:       { type: String, default: '10:00 AM - 11:30 AM' },
  serviceBayNo:   { type: String, default: 'Bay-1 (Express Maintenance)' },
  serviceType:    { type: String, default: 'General Periodic Service' },
  notes:          { type: String, default: '' },
  status:         { type: String, default: 'Booked' }
}, { timestamps: true });

appointmentSchema.pre('save', function () {
  if (!this.appointmentId) {
    this.appointmentId = `APT-${Date.now()}`;
  }
});

module.exports = mongoose.model('Appointment', appointmentSchema);
