const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema({
  staffId:          { type: String, unique: true },
  name:             { type: String, required: true },
  role:             { type: String, required: true },
  department:       { type: String, default: 'Sales & Client Advisory' },
  email:            { type: String, default: '' },
  phone:            { type: String, default: '' },
  salesClosed:      { type: Number, default: 0 },
  revenueGenerated: { type: Number, default: 0 },
  avatar:           { type: String, default: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80' },
  salary:           { type: Number, default: 45000 },
  joiningDate:      { type: String, default: () => new Date().toISOString().split('T')[0] },
  status:           { type: String, default: 'Active' }
}, { timestamps: true });

staffSchema.pre('save', function () {
  if (!this.staffId) {
    this.staffId = `STF-${Date.now()}`;
  }
});

module.exports = mongoose.model('Staff', staffSchema);
