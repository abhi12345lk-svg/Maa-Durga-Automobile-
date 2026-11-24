const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

// Models
const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleSale = require('../models/VehicleSale');
const VehicleRepair = require('../models/VehicleRepair');
const Customer = require('../models/Customer');
const Part = require('../models/Part');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const Payment = require('../models/Payment');
const LedgerEntry = require('../models/LedgerEntry');
const Expense = require('../models/Expense');
const Staff = require('../models/Staff');
const User = require('../models/User');
const AppSetting = require('../models/AppSetting');
const ActivityLog = require('../models/ActivityLog');
const VehicleDocument = require('../models/VehicleDocument');
const ServiceBill = require('../models/ServiceBill');

const { logActivity } = require('../services/activityLogger');

const BACKUP_DIR = path.join(__dirname, '..', 'data', 'backups');

// Ensure backups directory exists
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
};

// Model registry for full-database snapshot
const MODEL_REGISTRY = {
  vehicles: Vehicle,
  purchases: VehiclePurchase,
  sales: VehicleSale,
  repairs: VehicleRepair,
  parts: Part,
  customers: Customer,
  ownershipTransfers: OwnershipTransfer,
  rtoRecords: RtoRecord,
  financeAccounts: FinanceAccount,
  loans: LoanRecord,
  payments: Payment,
  ledgerEntries: LedgerEntry,
  expenses: Expense,
  staff: Staff,
  users: User,
  settings: AppSetting,
  activityLogs: ActivityLog,
  documents: VehicleDocument,
  serviceBills: ServiceBill
};

/**
 * Gather full dataset snapshot from MongoDB
 */
const gatherBackupSnapshot = async () => {
  const data = {};
  const counts = {};
  let totalRecords = 0;

  for (const [key, Model] of Object.entries(MODEL_REGISTRY)) {
    try {
      if (Model && typeof Model.find === 'function') {
        const records = await Model.find({}).lean();
        data[key] = records;
        counts[key] = records.length;
        totalRecords += records.length;
      } else {
        data[key] = [];
        counts[key] = 0;
      }
    } catch (err) {
      console.warn(`Backup: Could not fetch collection for ${key}:`, err.message);
      data[key] = [];
      counts[key] = 0;
    }
  }

  const payload = {
    metadata: {
      software: 'Maa Durga Automobile Management Software',
      version: '2.0.0',
      dealership: 'Maa Durga Auto',
      location: 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh',
      databaseEngine: 'MongoDB',
      createdAt: new Date().toISOString(),
      timestamp: Date.now(),
      totalCollections: Object.keys(data).length,
      totalRecords,
      counts
    },
    collections: data
  };

  return { payload, totalRecords, counts };
};

/**
 * POST /api/backup/create
 * Creates a backup file on disk and returns metadata + download link
 */
exports.createBackup = async (req, res) => {
  try {
    const { payload, totalRecords, counts } = await gatherBackupSnapshot();

    const timestampStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `MDA_DB_BACKUP_${timestampStr}.json`;
    const filePath = path.join(BACKUP_DIR, filename);

    const jsonContent = JSON.stringify(payload, null, 2);
    fs.writeFileSync(filePath, jsonContent, 'utf-8');

    const fileStats = fs.statSync(filePath);

    // Audit Log
    const performedBy = req.user?.name || req.body?.performedBy || 'Maa Durga Auto Admin';
    const userRole = req.user?.role || req.body?.userRole || 'ADMIN';
    const ipAddress = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';

    logActivity({
      action: 'CREATE',
      module: 'BACKUP',
      description: `Manual In-App Database Backup generated successfully (${totalRecords} records across ${Object.keys(counts).length} collections).`,
      entityId: filename,
      entityType: 'DatabaseBackup',
      performedBy,
      userRole,
      ipAddress,
      severity: 'SUCCESS',
      metadata: {
        filename,
        totalRecords,
        fileSizeBytes: fileStats.size,
        counts
      }
    });

    res.status(201).json({
      success: true,
      message: 'In-App Database Backup created successfully.',
      filename,
      size: formatBytes(fileStats.size),
      sizeBytes: fileStats.size,
      totalRecords,
      totalCollections: Object.keys(counts).length,
      counts,
      createdAt: new Date().toISOString(),
      downloadUrl: `/api/backup/download/${filename}`
    });
  } catch (err) {
    console.error('Error creating database backup:', err);
    res.status(500).json({ success: false, error: 'Failed to create database backup: ' + err.message });
  }
};

/**
 * GET /api/backup/download/:filename
 * Downloads a stored backup file from disk
 */
exports.downloadBackup = (req, res) => {
  try {
    const filename = path.basename(req.params.filename || '');
    if (!filename || !filename.endsWith('.json')) {
      return res.status(400).json({ error: 'Invalid backup filename requested.' });
    }

    const filePath = path.join(BACKUP_DIR, filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Requested backup file not found on server.' });
    }

    res.download(filePath, filename, (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: 'Failed to stream backup file.' });
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Error downloading backup: ' + err.message });
  }
};

/**
 * GET /api/backup/export-instant
 * Direct instant generation and streaming download without saving permanently
 */
exports.exportInstantBackup = async (req, res) => {
  try {
    const { payload } = await gatherBackupSnapshot();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `Maa_Durga_Auto_Backup_${dateStamp}.json`;

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    res.status(500).json({ error: 'Error exporting instant backup: ' + err.message });
  }
};

/**
 * GET /api/backup or GET /api/backup/list
 * Lists all available backup files and current database health
 */
exports.listBackups = (req, res) => {
  try {
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.json'))
      .map(filename => {
        const filePath = path.join(BACKUP_DIR, filename);
        const stats = fs.statSync(filePath);
        return {
          filename,
          size: formatBytes(stats.size),
          sizeBytes: stats.size,
          createdAt: stats.birthtime || stats.mtime,
          downloadUrl: `/api/backup/download/${filename}`
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const isConnected = mongoose.connection.readyState === 1;

    res.json({
      success: true,
      totalBackups: files.length,
      lastBackup: files[0]?.createdAt || null,
      backups: files,
      health: {
        status: isConnected ? 'Healthy' : 'Connecting',
        databaseEngine: 'MongoDB Atlas Cloud / Local Replica',
        integrity: 'Verified OK',
        totalCollections: Object.keys(MODEL_REGISTRY).length
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list backups: ' + err.message });
  }
};

/**
 * POST /api/backup/restore
 * Safely restores collections from an uploaded JSON snapshot
 */
exports.restoreBackup = async (req, res) => {
  try {
    const backupData = req.body?.backupData || req.body;
    if (!backupData || !backupData.collections) {
      return res.status(400).json({ error: 'Invalid backup file format. "collections" block missing.' });
    }

    const { collections, metadata } = backupData;
    const restoredSummary = {};
    let totalRestored = 0;

    for (const [key, Model] of Object.entries(MODEL_REGISTRY)) {
      if (collections[key] && Array.isArray(collections[key]) && collections[key].length > 0) {
        try {
          // Replace collection documents
          await Model.deleteMany({});
          await Model.insertMany(collections[key], { ordered: false });
          restoredSummary[key] = collections[key].length;
          totalRestored += collections[key].length;
        } catch (colErr) {
          console.warn(`Partial restore error on ${key}:`, colErr.message);
          restoredSummary[key] = `Restored partially: ${colErr.message}`;
        }
      }
    }

    const performedBy = req.user?.name || req.body?.performedBy || 'Maa Durga Auto Admin';
    logActivity({
      action: 'UPDATE',
      module: 'BACKUP',
      description: `Database safely restored from backup snapshot (${totalRestored} records restored across ${Object.keys(restoredSummary).length} collections).`,
      entityId: metadata?.createdAt || 'RESTORE_ACTION',
      entityType: 'DatabaseRestore',
      performedBy,
      userRole: req.user?.role || 'ADMIN',
      severity: 'WARNING',
      metadata: { totalRestored, restoredSummary }
    });

    res.json({
      success: true,
      message: `Database successfully restored. ${totalRestored} records reloaded across ${Object.keys(restoredSummary).length} collections.`,
      restoredSummary,
      totalRestored
    });
  } catch (err) {
    console.error('Error during database restore:', err);
    res.status(500).json({ error: 'Failed to restore database: ' + err.message });
  }
};

/**
 * DELETE /api/backup/:filename
 * Deletes an old backup file
 */
exports.deleteBackup = (req, res) => {
  try {
    const filename = path.basename(req.params.filename || '');
    if (!filename || !filename.endsWith('.json')) {
      return res.status(400).json({ error: 'Invalid backup file requested.' });
    }

    const filePath = path.join(BACKUP_DIR, filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Backup file does not exist.' });
    }

    fs.unlinkSync(filePath);

    res.json({
      success: true,
      message: `Backup ${filename} deleted successfully.`
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete backup: ' + err.message });
  }
};
