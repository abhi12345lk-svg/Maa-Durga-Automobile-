const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

// Base storage directories (Completely outside public static paths)
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const STORAGE_BASE = isServerless ? path.join('/tmp', 'storage') : path.join(__dirname, '..', 'storage');
const BACKUP_DIR = path.join(STORAGE_BASE, 'backups');
const SAFEGUARD_DIR = path.join(STORAGE_BASE, 'safeguards');
const JOURNAL_DIR = path.join(STORAGE_BASE, 'restore_journal');

// Ensure all private storage directories exist (safe for read-only serverless filesystems)
[STORAGE_BASE, BACKUP_DIR, SAFEGUARD_DIR, JOURNAL_DIR].forEach(dir => {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch (err) {
    // Gracefully bypass if running on read-only serverless container
  }
});

/**
 * Format bytes into human readable format
 */
const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
};

/**
 * Persist or update a restore journal entry on disk
 */
const saveJournal = (journal) => {
  const filePath = path.join(JOURNAL_DIR, `RESTORE_JOURNAL_${journal.restoreId}.json`);
  fs.writeFileSync(filePath, JSON.stringify(journal, null, 2), 'utf-8');
  return filePath;
};

/**
 * Read a restore journal by ID
 */
const readJournal = (restoreId) => {
  const filePath = path.join(JOURNAL_DIR, `RESTORE_JOURNAL_${restoreId}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
};

/**
 * List all restore journals on disk
 */
const listJournals = () => {
  if (!fs.existsSync(JOURNAL_DIR)) return [];
  return fs.readdirSync(JOURNAL_DIR)
    .filter(f => f.startsWith('RESTORE_JOURNAL_') && f.endsWith('.json'))
    .map(f => {
      try {
        return JSON.parse(fs.readFileSync(path.join(JOURNAL_DIR, f), 'utf-8'));
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
};

/**
 * Initiate a new restore journal before any database modifications begin
 */
const initiateRestoreJournal = ({
  restoreId,
  targetCollections,
  safeguardFilename,
  performedBy,
  userRole
}) => {
  const id = restoreId || `RES_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const journal = {
    restoreId: id,
    status: 'IN_PROGRESS',
    createdAt: new Date().toISOString(),
    safeguardFilename,
    targetCollections: [...targetCollections],
    completedCollections: [],
    error: null,
    finishedAt: null,
    performedBy: performedBy || 'Maa Durga Auto Admin',
    userRole: userRole || 'ADMIN',
    recoveryAttempts: 0,
    recoveryHistory: []
  };

  saveJournal(journal);
  return journal;
};

/**
 * Record a single collection replacement completion in the journal
 */
const markCollectionRestored = (journal, collectionKey) => {
  if (!journal.completedCollections.includes(collectionKey)) {
    journal.completedCollections.push(collectionKey);
  }
  saveJournal(journal);
};

/**
 * Mark a restore operation as successfully completed
 */
const markRestoreCompleted = (journal, totalRestored, summary) => {
  journal.status = 'COMPLETED';
  journal.finishedAt = new Date().toISOString();
  journal.totalRestored = totalRestored;
  journal.restoredSummary = summary;
  saveJournal(journal);
};

/**
 * Mark a restore operation as failed/rolled back or recovery required
 */
const markRestoreFailed = (journal, { status, error, rollbackErrors = [] }) => {
  journal.status = status; // 'ROLLED_BACK' | 'ROLLBACK_FAILED' | 'RECOVERY_REQUIRED'
  journal.finishedAt = new Date().toISOString();
  journal.error = error;
  journal.rollbackErrors = rollbackErrors;
  saveJournal(journal);
};

/**
 * Validate a safeguard snapshot on disk
 */
const validateSafeguardFile = (safeguardFilename) => {
  if (!safeguardFilename) return { valid: false, error: 'No safeguard filename provided' };
  
  // Check in SAFEGUARD_DIR first, fallback to BACKUP_DIR
  let filePath = path.join(SAFEGUARD_DIR, safeguardFilename);
  if (!fs.existsSync(filePath)) {
    filePath = path.join(BACKUP_DIR, safeguardFilename);
  }

  if (!fs.existsSync(filePath)) {
    return { valid: false, error: `Safeguard file '${safeguardFilename}' not found on disk.` };
  }

  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (!raw || raw.trim().length === 0) {
      return { valid: false, error: 'Safeguard file is empty (0 bytes).' };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.collections || typeof parsed.collections !== 'object') {
      return { valid: false, error: 'Safeguard file is missing the required "collections" block or is malformed.' };
    }
    return { valid: true, data: parsed, filePath };
  } catch (parseErr) {
    return { valid: false, error: `Safeguard JSON parsing failed: ${parseErr.message}` };
  }
};

/**
 * Startup Recovery Engine:
 * Scans journals for interrupted restores (IN_PROGRESS, ROLLBACK_FAILED, RECOVERY_REQUIRED)
 * Validates the pre-restore safeguard before touching data.
 * Recovers data or safely blocks if safeguard is corrupt.
 */
const runStartupRecoveryCheck = async (modelRegistry) => {
  const journals = listJournals();
  const interrupted = journals.filter(j =>
    j.status === 'IN_PROGRESS' ||
    j.status === 'ROLLBACK_FAILED' ||
    j.status === 'RECOVERY_REQUIRED'
  );

  if (interrupted.length === 0) {
    return { recovered: false, count: 0, details: [] };
  }

  console.warn(`[RECOVERY MONITOR] Detected ${interrupted.length} interrupted or unverified restore journal(s). Evaluating recovery safety...`);

  const results = [];

  for (const journal of interrupted) {
    console.warn(`[RECOVERY MONITOR] Processing journal ${journal.restoreId} (Status: ${journal.status}, Target collections: ${journal.targetCollections.join(', ')})`);

    // Guard against infinite recovery loops
    if ((journal.recoveryAttempts || 0) >= 3) {
      console.error(`[RECOVERY BLOCKED] Journal ${journal.restoreId} has reached max recovery attempts (${journal.recoveryAttempts}). Halting automatic recovery to prevent data corruption.`);
      journal.status = 'RECOVERY_FAILED_HALTED';
      journal.recoveryHistory.push({
        timestamp: new Date().toISOString(),
        action: 'HALTED_MAX_ATTEMPTS',
        reason: 'Maximum recovery attempts reached.'
      });
      saveJournal(journal);
      results.push({ restoreId: journal.restoreId, status: 'HALTED_MAX_ATTEMPTS' });
      continue;
    }

    // Validate safeguard file
    const validation = validateSafeguardFile(journal.safeguardFilename);
    if (!validation.valid) {
      console.error(`[RECOVERY BLOCKED] Interrupted restore ${journal.restoreId} cannot be automatically recovered: ${validation.error}. Database left intact to avoid data loss.`);
      journal.status = 'CORRUPT_SAFEGUARD_BLOCKED';
      journal.recoveryHistory.push({
        timestamp: new Date().toISOString(),
        action: 'BLOCKED',
        error: validation.error
      });
      saveJournal(journal);
      results.push({ restoreId: journal.restoreId, status: 'CORRUPT_SAFEGUARD_BLOCKED', error: validation.error });
      continue;
    }

    // Safeguard is valid -> Safely restore the pre-restore state
    journal.recoveryAttempts = (journal.recoveryAttempts || 0) + 1;
    saveJournal(journal);

    try {
      const safeguardData = validation.data.collections;
      let restoredCount = 0;
      const recoveredSummary = {};

      for (const [key, docs] of Object.entries(safeguardData)) {
        const Model = modelRegistry[key];
        if (!Model) continue;

        // Clean current collection state and reinsert pre-restore documents
        await Model.deleteMany({});
        if (Array.isArray(docs) && docs.length > 0) {
          await Model.insertMany(docs, { ordered: false });
        }
        recoveredSummary[key] = docs ? docs.length : 0;
        restoredCount += docs ? docs.length : 0;
      }

      journal.status = 'RECOVERED_ON_STARTUP';
      journal.recoveredAt = new Date().toISOString();
      journal.recoveryHistory.push({
        timestamp: new Date().toISOString(),
        action: 'RECOVERED_ON_STARTUP',
        restoredCount,
        recoveredSummary
      });
      saveJournal(journal);

      console.log(`[RECOVERY SUCCESS] Interrupted restore ${journal.restoreId} successfully recovered on startup (${restoredCount} records restored).`);
      results.push({ restoreId: journal.restoreId, status: 'RECOVERED_ON_STARTUP', restoredCount, recoveredSummary });
    } catch (recoverErr) {
      console.error(`[RECOVERY FAILED] Error during startup recovery of ${journal.restoreId}:`, recoverErr.message);
      journal.status = 'RECOVERY_REQUIRED';
      journal.recoveryHistory.push({
        timestamp: new Date().toISOString(),
        action: 'RECOVERY_ERROR',
        error: recoverErr.message
      });
      saveJournal(journal);
      results.push({ restoreId: journal.restoreId, status: 'RECOVERY_REQUIRED', error: recoverErr.message });
    }
  }

  return { recovered: true, count: interrupted.length, results };
};

/**
 * Safeguard snapshot retention and disk audit
 */
const getStorageAuditStats = () => {
  const getDirFiles = (dir) => {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).map(f => {
      try {
        const fp = path.join(dir, f);
        const st = fs.statSync(fp);
        return { filename: f, size: st.size, mtime: st.mtime };
      } catch {
        return null;
      }
    }).filter(Boolean);
  };

  const backups = getDirFiles(BACKUP_DIR).filter(f => f.filename.endsWith('.json') && !f.filename.startsWith('MDA_PRE_RESTORE_SAFEGUARD'));
  const safeguards = [
    ...getDirFiles(SAFEGUARD_DIR).filter(f => f.filename.endsWith('.json')),
    ...getDirFiles(BACKUP_DIR).filter(f => f.filename.startsWith('MDA_PRE_RESTORE_SAFEGUARD'))
  ];
  const journals = getDirFiles(JOURNAL_DIR).filter(f => f.filename.endsWith('.json'));

  const sumSize = (arr) => arr.reduce((acc, f) => acc + f.size, 0);

  const totalBackupSize = sumSize(backups);
  const totalSafeguardSize = sumSize(safeguards);
  const totalJournalSize = sumSize(journals);
  const totalStorageSize = totalBackupSize + totalSafeguardSize + totalJournalSize;

  return {
    backups: {
      count: backups.length,
      sizeBytes: totalBackupSize,
      sizeFormatted: formatBytes(totalBackupSize)
    },
    safeguards: {
      count: safeguards.length,
      sizeBytes: totalSafeguardSize,
      sizeFormatted: formatBytes(totalSafeguardSize)
    },
    journals: {
      count: journals.length,
      sizeBytes: totalJournalSize,
      sizeFormatted: formatBytes(totalJournalSize)
    },
    totalStorage: {
      sizeBytes: totalStorageSize,
      sizeFormatted: formatBytes(totalStorageSize)
    },
    retentionPolicy: {
      rule1: 'Safeguards associated with incomplete or recovery-required restores are PERMANENTLY PROTECTED.',
      rule2: 'Minimum 5 latest completed safeguards are always retained.',
      rule3: 'Resolved safeguards older than 30 days eligible for pruning only if count > 5.',
      rule4: 'Zero automated deletion of active dealership backup archives.'
    }
  };
};

module.exports = {
  STORAGE_BASE,
  BACKUP_DIR,
  SAFEGUARD_DIR,
  JOURNAL_DIR,
  formatBytes,
  saveJournal,
  readJournal,
  listJournals,
  initiateRestoreJournal,
  markCollectionRestored,
  markRestoreCompleted,
  markRestoreFailed,
  validateSafeguardFile,
  runStartupRecoveryCheck,
  getStorageAuditStats
};
