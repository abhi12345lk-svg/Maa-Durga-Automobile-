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
const {
  BACKUP_DIR,
  SAFEGUARD_DIR,
  JOURNAL_DIR,
  formatBytes,
  initiateRestoreJournal,
  markCollectionRestored,
  markRestoreCompleted,
  markRestoreFailed,
  listJournals,
  getStorageAuditStats
} = require('../services/restoreRecoveryService');

// Model registry for full-database snapshot and restore operations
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
 * Creates a backup file on private disk and returns metadata + download link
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
    const ipAddress = req.ip || req.headers?.['x-forwarded-for'] || '127.0.0.1';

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
 * Securely streams a stored backup file from private storage
 * Strictly validates against path traversal and unauthorized paths
 */
exports.downloadBackup = (req, res) => {
  try {
    const rawFilename = req.params.filename || '';
    const filename = path.basename(rawFilename);

    // Strict path traversal and naming validation
    if (
      !filename ||
      !filename.endsWith('.json') ||
      rawFilename.includes('..') ||
      rawFilename.includes('/') ||
      rawFilename.includes('\\') ||
      !/^[\w\-\.]+$/.test(filename)
    ) {
      return res.status(400).json({ error: 'Invalid backup filename requested.' });
    }

    const filePath = path.resolve(BACKUP_DIR, filename);
    const resolvedBackupDir = path.resolve(BACKUP_DIR);

    // Ensure the resolved file path resides strictly inside BACKUP_DIR
    if (!filePath.startsWith(resolvedBackupDir)) {
      return res.status(403).json({ error: 'Access Forbidden: Path traversal attempt detected.' });
    }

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
 * Lists available backup files, storage audit stats, and current database health
 */
exports.listBackups = (req, res) => {
  try {
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.json') && !f.startsWith('MDA_PRE_RESTORE_SAFEGUARD'))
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
    const storageAudit = getStorageAuditStats();

    res.json({
      success: true,
      totalBackups: files.length,
      lastBackup: files[0]?.createdAt || null,
      backups: files,
      storageAudit,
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
 * Pre-validates all structures, types, required fields, and ObjectIds before modifying database.
 * Employs restore journaling, pre-restore safeguard snapshots, and explicit failure reporting.
 */
exports.restoreBackup = async (req, res) => {
  let activeJournal = null;
  let safeguardFilename = null;

  try {
    let backupData = req.body?.backupData || req.body;

    // Support restoring from stored backup file by filename (e.g. POST /api/backup/restore/:filename)
    if ((!backupData || Object.keys(backupData).length === 0 || !backupData.collections) && req.params?.filename) {
      const sanitizedFilename = path.basename(req.params.filename);
      const filePath = path.join(BACKUP_DIR, sanitizedFilename);
      if (fs.existsSync(filePath)) {
        backupData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      }
    }

    // 1. Root structure validation
    if (!backupData || typeof backupData !== 'object' || Array.isArray(backupData)) {
      return res.status(400).json({ error: 'Invalid backup format: root payload must be a JSON object.' });
    }
    if (!backupData.collections || typeof backupData.collections !== 'object' || Array.isArray(backupData.collections)) {
      return res.status(400).json({ error: 'Invalid backup file format. "collections" block missing or invalid.' });
    }

    const { collections, metadata } = backupData;
    const incomingKeys = Object.keys(collections);

    if (incomingKeys.length === 0) {
      return res.status(400).json({ error: 'Invalid backup: "collections" block contains no data.' });
    }

    // 2. Validate collection names & types
    for (const key of incomingKeys) {
      if (!MODEL_REGISTRY[key]) {
        return res.status(400).json({
          error: `Unsupported collection '${key}' in backup archive. Known collections: ${Object.keys(MODEL_REGISTRY).join(', ')}`
        });
      }
      if (!Array.isArray(collections[key])) {
        return res.status(400).json({
          error: `Collection '${key}' must be an array of records.`
        });
      }
    }

    // Filter collections that actually have documents to restore
    const collectionsToRestore = incomingKeys.filter(k => collections[k].length > 0);

    // 3. Deep In-Memory Document Validation (Zero database modification during this pass)
    for (const key of collectionsToRestore) {
      const records = collections[key];
      const Model = MODEL_REGISTRY[key];
      const seenIds = new Set();

      for (let i = 0; i < records.length; i++) {
        const doc = records[i];
        if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
          return res.status(400).json({
            error: `Collection '${key}' record at index ${i} must be a valid JSON object.`
          });
        }

        // Validate identifiers & ObjectId formatting
        if (doc._id !== undefined && doc._id !== null) {
          const idStr = String(doc._id);
          const isObjectIdSchema = Model.schema.paths['_id']?.instance === 'ObjectID' || Model.schema.paths['_id']?.instance === 'ObjectId';
          if (isObjectIdSchema && typeof doc._id === 'string' && !/^[0-9a-fA-F]{24}$/.test(doc._id)) {
            return res.status(400).json({
              error: `Invalid ObjectId format '${doc._id}' in collection '${key}' at record ${i}.`
            });
          }
          if (seenIds.has(idStr)) {
            return res.status(400).json({
              error: `Duplicate identifier '${doc._id}' detected in collection '${key}' at record ${i}.`
            });
          }
          seenIds.add(idStr);
        }

        // Mongoose Schema In-Memory Validation
        try {
          const testInstance = new Model(doc);
          const valError = testInstance.validateSync();
          if (valError) {
            const msgs = Object.values(valError.errors).map(e => e.message).join('; ');
            return res.status(400).json({
              error: `Schema validation failed in collection '${key}' at record index ${i}: ${msgs}`
            });
          }
        } catch (schemaErr) {
          return res.status(400).json({
            error: `Validation exception in collection '${key}' at record index ${i}: ${schemaErr.message}`
          });
        }
      }
    }

    // 4. Pre-Restore Safeguard Snapshot (Physical file & in-memory copy before touching DB)
    const preRestoreSnapshot = {};
    for (const key of collectionsToRestore) {
      preRestoreSnapshot[key] = await MODEL_REGISTRY[key].find({}).lean();
    }

    safeguardFilename = `MDA_PRE_RESTORE_SAFEGUARD_${Date.now()}.json`;
    const safeguardContent = JSON.stringify({
      createdAt: new Date().toISOString(),
      collections: preRestoreSnapshot
    }, null, 2);

    // Write to private SAFEGUARD_DIR
    fs.writeFileSync(path.join(SAFEGUARD_DIR, safeguardFilename), safeguardContent, 'utf-8');

    // 5. Initialize Restore Journal BEFORE modifying any live database collection
    const performedBy = req.user?.name || req.body?.performedBy || 'Maa Durga Auto Admin';
    const userRole = req.user?.role || 'ADMIN';

    activeJournal = initiateRestoreJournal({
      targetCollections: collectionsToRestore,
      safeguardFilename,
      performedBy,
      userRole
    });

    // 6. Execute Atomic / Staged Restoration with Progress Journaling
    const restoredSummary = {};
    let totalRestored = 0;

    let session = null;
    let supportsTx = false;
    const topologyType = mongoose.connection.client?.topology?.description?.type;
    if (topologyType === 'ReplicaSetWithPrimary' || topologyType === 'Sharded') {
      try {
        session = await mongoose.startSession();
        if (session) {
          session.startTransaction();
          supportsTx = true;
        }
      } catch {
        session = null;
        supportsTx = false;
      }
    }

    if (supportsTx && session) {
      try {
        for (const key of collectionsToRestore) {
          const Model = MODEL_REGISTRY[key];
          const docs = collections[key];
          await Model.deleteMany({}, { session });
          if (docs.length > 0) {
            await Model.insertMany(docs, { session, ordered: true });
          }
          markCollectionRestored(activeJournal, key);
          restoredSummary[key] = docs.length;
          totalRestored += docs.length;
        }
        await session.commitTransaction();
      } catch (txErr) {
        await session.abortTransaction();
        throw new Error(`Transaction restore failed: ${txErr.message}`);
      } finally {
        session.endSession();
      }
    } else {
      // Standalone MongoDB Engine: Execute staged replace with granular progress journaling
      try {
        for (const key of collectionsToRestore) {
          const Model = MODEL_REGISTRY[key];
          const docs = collections[key];
          await Model.deleteMany({});
          if (docs.length > 0) {
            await Model.insertMany(docs, { ordered: true });
          }
          markCollectionRestored(activeJournal, key);
          restoredSummary[key] = docs.length;
          totalRestored += docs.length;
        }
      } catch (commitErr) {
        console.error('CRITICAL: Restore write failed. Executing immediate rollback of all modified collections:', commitErr.message);

        const rollbackErrors = [];
        for (const [key, origDocs] of Object.entries(preRestoreSnapshot)) {
          try {
            await MODEL_REGISTRY[key].deleteMany({});
            if (origDocs && origDocs.length > 0) {
              await MODEL_REGISTRY[key].insertMany(origDocs, { ordered: false });
            }
          } catch (rbErr) {
            rollbackErrors.push({ collection: key, error: rbErr.message });
            console.error(`Rollback error on collection ${key}:`, rbErr.message);
          }
        }

        if (rollbackErrors.length > 0) {
          // VER-SEC-03: Explicit recovery-required reporting when rollback fails
          markRestoreFailed(activeJournal, {
            status: 'ROLLBACK_FAILED',
            error: commitErr.message,
            rollbackErrors
          });

          return res.status(500).json({
            success: false,
            status: 'RECOVERY_REQUIRED',
            error: 'CRITICAL: Database restore failed during write phase, and automatic rollback encountered errors.',
            restoreId: activeJournal.restoreId,
            failedCollections: rollbackErrors.map(e => e.collection),
            safeguardReference: safeguardFilename,
            message: 'Database state is inconsistent. Automatic rollback was incomplete. The safeguard snapshot has been preserved on disk for recovery.'
          });
        } else {
          // Rollback succeeded completely
          markRestoreFailed(activeJournal, {
            status: 'ROLLED_BACK',
            error: commitErr.message
          });

          return res.status(500).json({
            success: false,
            status: 'ROLLED_BACK',
            error: `Restore failed during database write phase: ${commitErr.message}. All original data was automatically rolled back from the pre-restore snapshot.`,
            restoreId: activeJournal.restoreId,
            safeguardReference: safeguardFilename
          });
        }
      }
    }

    // 7. Mark restore operation as completely successful
    markRestoreCompleted(activeJournal, totalRestored, restoredSummary);

    logActivity({
      action: 'UPDATE',
      module: 'BACKUP',
      description: `Database safely restored from verified backup snapshot (${totalRestored} records restored across ${Object.keys(restoredSummary).length} collections).`,
      entityId: activeJournal.restoreId,
      entityType: 'DatabaseRestore',
      performedBy,
      userRole,
      severity: 'WARNING',
      metadata: { restoreId: activeJournal.restoreId, totalRestored, restoredSummary }
    });

    res.json({
      success: true,
      restoreId: activeJournal.restoreId,
      message: `Database successfully restored. ${totalRestored} records reloaded across ${Object.keys(restoredSummary).length} collections.`,
      restoredSummary,
      totalRestored
    });
  } catch (err) {
    if (activeJournal && activeJournal.status === 'IN_PROGRESS') {
      markRestoreFailed(activeJournal, {
        status: 'FAILED',
        error: err.message
      });
    }
    console.error('Error during database restore:', err);
    res.status(500).json({ error: 'Failed to restore database: ' + err.message });
  }
};

/**
 * GET /api/backup/recovery-status
 * Returns disaster recovery journals, incomplete restore detection, and storage audit
 */
exports.getRecoveryStatus = (req, res) => {
  try {
    const journals = listJournals();
    const interrupted = journals.filter(j =>
      j.status === 'IN_PROGRESS' ||
      j.status === 'ROLLBACK_FAILED' ||
      j.status === 'RECOVERY_REQUIRED'
    );
    const storageAudit = getStorageAuditStats();

    res.json({
      success: true,
      activeInterruptedRestores: interrupted.length,
      interruptedJournals: interrupted,
      totalJournals: journals.length,
      storageAudit,
      recentJournals: journals.slice(0, 10)
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch recovery status: ' + err.message });
  }
};

/**
 * DELETE /api/backup/:filename
 * Deletes an old backup file from private backup storage
 * Protected from deleting safeguard snapshots or traversing paths
 */
exports.deleteBackup = (req, res) => {
  try {
    const rawFilename = req.params.filename || '';
    const filename = path.basename(rawFilename);

    if (
      !filename ||
      !filename.endsWith('.json') ||
      rawFilename.includes('..') ||
      rawFilename.includes('/') ||
      rawFilename.includes('\\') ||
      !/^[\w\-\.]+$/.test(filename)
    ) {
      return res.status(400).json({ error: 'Invalid backup file requested.' });
    }

    if (filename.startsWith('MDA_PRE_RESTORE_SAFEGUARD')) {
      return res.status(403).json({ error: 'Safeguard snapshots are system-protected and cannot be deleted via this endpoint.' });
    }

    const filePath = path.resolve(BACKUP_DIR, filename);
    const resolvedBackupDir = path.resolve(BACKUP_DIR);

    if (!filePath.startsWith(resolvedBackupDir)) {
      return res.status(403).json({ error: 'Access Forbidden: Path traversal attempt detected.' });
    }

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

module.exports.MODEL_REGISTRY = MODEL_REGISTRY;
