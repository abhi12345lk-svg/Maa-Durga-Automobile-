const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  feedbackId:     { type: String, unique: true },
  customerName:   { type: String, required: true },
  customerPhone:  { type: String, default: '' },
  serviceType:    { type: String, default: 'Vehicle Purchase' }, // Vehicle Purchase | Periodic Service | Body Repair
  rating:         { type: Number, default: 5 },
  comments:       { type: String, default: '' },
  executiveName:  { type: String, default: '' },
  date:           { type: String, default: () => new Date().toISOString().split('T')[0] }
}, { timestamps: true });

feedbackSchema.pre('save', function () {
  if (!this.feedbackId) {
    this.feedbackId = `FB-${Date.now()}`;
  }
});

module.exports = mongoose.model('Feedback', feedbackSchema);
