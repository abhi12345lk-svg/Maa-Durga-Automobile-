const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, lowercase: true },
  passwordHash: { type: String, required: true },
  name: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['ADMIN', 'MANAGER', 'ACCOUNTANT', 'STAFF', 'OWNER', 'WORKSHOP', 'FINANCE', 'SALES_EXECUTIVE'], 
    default: 'STAFF' 
  },
  email: { type: String, trim: true },
  phone: { type: String, trim: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

// Pre-save password hashing
userSchema.pre('save', async function () {
  if (!this.isModified('passwordHash')) return;
  // If not already hashed by bcrypt
  if (!this.passwordHash.startsWith('$2a$') && !this.passwordHash.startsWith('$2b$')) {
    const salt = await bcrypt.genSalt(10);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  }
});

// Compare password
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (this.passwordHash.startsWith('$2a$') || this.passwordHash.startsWith('$2b$')) {
    return await bcrypt.compare(enteredPassword, this.passwordHash);
  }
  // Fallback for plain text legacy
  return enteredPassword === this.passwordHash;
};

module.exports = mongoose.model('User', userSchema);
