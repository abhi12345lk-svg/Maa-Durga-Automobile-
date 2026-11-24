const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  logId: { 
    type: String, 
    required: true, 
    unique: true, 
    index: true 
  },
  action: { 
    type: String, 
    enum: ['CREATE', 'UPDATE', 'DELETE', 'STATUS_CHANGE', 'PAYMENT', 'LOGIN', 'LOGOUT', 'EXPORT', 'SETTINGS_CHANGE', 'OTHER'], 
    required: true,
    index: true
  },
  module: { 
    type: String, 
    enum: [
      'VEHICLES', 
      'PURCHASES', 
      'SALES', 
      'REPAIRS', 
      'PARTS', 
      'TRANSFERS', 
      'RTO', 
      'FINANCE', 
      'LOANS', 
      'LEDGER', 
      'PAYMENTS', 
      'SETTINGS', 
      'AUTH', 
      'CUSTOMERS', 
      'STAFF',
      'BACKUP',
      'SECURITY'
    ], 
    required: true,
    index: true
  },
  description: { 
    type: String, 
    required: true, 
    trim: true 
  },
  entityId: { 
    type: String, 
    default: '', 
    trim: true,
    index: true
  },
  entityType: { 
    type: String, 
    default: '' 
  },
  performedBy: { 
    type: String, 
    default: 'Maa Durga Auto Admin', 
    trim: true,
    index: true
  },
  performedById: { 
    type: String, 
    default: '' 
  },
  userRole: { 
    type: String, 
    default: 'ADMIN' 
  },
  ipAddress: { 
    type: String, 
    default: '127.0.0.1' 
  },
  severity: { 
    type: String, 
    enum: ['INFO', 'SUCCESS', 'WARNING', 'CRITICAL'], 
    default: 'INFO' 
  },
  metadata: { 
    type: mongoose.Schema.Types.Mixed, 
    default: {} 
  },
  timestamp: { 
    type: Date, 
    default: Date.now, 
    index: true 
  }
}, { timestamps: true });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
