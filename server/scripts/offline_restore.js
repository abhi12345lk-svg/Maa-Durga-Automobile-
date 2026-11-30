/**
 * Offline Restore Script for Maa Durga Automobile ERP
 * Phase 3C.7 Enterprise-Grade Desktop Implementation
 * 
 * Safety & Verification Protocols:
 * 1. Validates backup file existence, structural schema, and SHA-256 payload checksum.
 * 2. Restricts execution to local databases (localhost/127.0.0.1) to prevent accidental mutation of Atlas/Cloud.
 * 3. Takes an automatic, verified pre-restore safeguard snapshot (DB collections + files) before modifying any data.
 * 4. Deserializes BSON types (ObjectId, Date) while retaining full backward compatibility with legacy string _id backups.
 * 5. Extracts and validates physical document attachments into server/data/uploads and server/data/documents.
 * 6. Reports full audit summary and exact safeguard recovery instructions on failure.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');

const LOCAL_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/maa_durga_automobile';
const targetFile = process.argv[2];
const allowRemoteFlag = process.argv.includes('--allow-remote-test');

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Serialize document structures preserving MongoDB BSON types (for safeguard snapshot)
 */
function serializeBson(val) {
  if (val === null || val === undefined) return val;
  if (val instanceof mongoose.Types.ObjectId || (val && val._bsontype === 'ObjectID')) {
    return { $oid: val.toString() };
  }
  if (val instanceof Date) {
    return { $date: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return val.map(serializeBson);
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = serializeBson(v);
    }
    return out;
  }
  return val;
}

/**
 * Deserialize document structures, recreating authentic ObjectId and Date instances.
 * Also seamlessly converts legacy flat JSON backups where _id was a 24-character string.
 */
function deserializeBson(val) {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object') {
    if (val.$oid && typeof val.$oid === 'string' && Object.keys(val).length === 1) {
      return new mongoose.Types.ObjectId(val.$oid);
    }
    if (val.$date && typeof val.$date === 'string' && Object.keys(val).length === 1) {
      return new Date(val.$date);
    }
    if (Array.isArray(val)) {
      return val.map(deserializeBson);
    }
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (k === '_id' && typeof v === 'string' && /^[0-9a-fA-F]{24}$/.test(v)) {
        out[k] = new mongoose.Types.ObjectId(v);
      } else {
        out[k] = deserializeBson(v);
      }
    }
    return out;
  }
  return val;
}

/**
 * Scan and archive uploaded documents and images for safeguard
 */
function collectFiles(baseDataDir) {
  const fileEntries = [];
  const targetSubdirs = ['uploads', 'documents'];

  for (const sub of targetSubdirs) {
    const dirPath = path.join(baseDataDir, sub);
    if (!fs.existsSync(dirPath)) continue;

    function scan(curDir) {
      const entries = fs.readdirSync(curDir, { withFileTypes: true });
      for (const ent of entries) {
        const full = path.join(curDir, ent.name);
        if (ent.isDirectory()) {
          scan(full);
        } else if (ent.isFile()) {
          const relativePath = path.relative(baseDataDir, full).replace(/\\/g, '/');
          const buf = fs.readFileSync(full);
          fileEntries.push({
            relativePath,
            size: buf.length,
            sha256: sha256(buf),
            dataBase64: buf.toString('base64')
          });
        }
      }
    }
    scan(dirPath);
  }

  return fileEntries;
}

if (!targetFile) {
  console.error('❌ Error: Backup file not specified.');
  console.log('Usage: node offline_restore.js <path-to-backup.json>');
  process.exit(1);
}

const resolvedBackupPath = path.resolve(targetFile);
if (!fs.existsSync(resolvedBackupPath)) {
  console.error(`❌ Error: Backup file does not exist at: ${resolvedBackupPath}`);
  process.exit(1);
}

// ----------------------------------------------------------------------------
// 1. Validate Target Database Identity (Prevent Accidental Cloud Overwrite)
// ----------------------------------------------------------------------------
const isLocalDb = LOCAL_URI.includes('127.0.0.1') || LOCAL_URI.includes('localhost');
if (!isLocalDb && !allowRemoteFlag) {
  console.error('❌ CRITICAL SECURITY GUARD: Target MONGODB_URI is not a local database.');
  console.error(`URI: ${LOCAL_URI.replace(/\/\/[^@]+@/, '//***:***@')}`);
  console.error('Restoring to remote/cloud databases via offline_restore is blocked to safeguard production data.');
  process.exit(1);
}

(async () => {
  console.log('========================================================================');
  console.log('🔄 MAA DURGA AUTOMOBILE — SAFE OFFLINE DATABASE RESTORE UTILITY');
  console.log('========================================================================');
  console.log(`Backup Source: ${resolvedBackupPath}`);

  // --------------------------------------------------------------------------
  // 2. Validate Backup File Schema & Integrity
  // --------------------------------------------------------------------------
  console.log('\n--- Step 1: Validating Backup File ---');
  let rawContent;
  try {
    rawContent = fs.readFileSync(resolvedBackupPath, 'utf-8');
  } catch (readErr) {
    throw new Error(`Unable to read backup file: ${readErr.message}`);
  }

  let backup;
  try {
    backup = JSON.parse(rawContent);
  } catch (parseErr) {
    throw new Error(`Backup file is corrupted or not valid JSON: ${parseErr.message}`);
  }

  if (!backup || typeof backup !== 'object' || !backup.tables || typeof backup.tables !== 'object') {
    throw new Error('Invalid backup format: root must contain a "tables" object.');
  }

  // Verify SHA-256 Checksum if present in manifest
  if (backup.manifest && backup.manifest.payloadChecksum) {
    const calculatedChecksum = sha256(JSON.stringify({
      tables: backup.tables,
      files: backup.files || []
    }));
    if (calculatedChecksum !== backup.manifest.payloadChecksum) {
      throw new Error(`Backup integrity check failed!\nExpected SHA-256: ${backup.manifest.payloadChecksum}\nCalculated SHA-256: ${calculatedChecksum}\nFile may be corrupted or tampered with.`);
    }
    console.log(`✓ Backup integrity verified (SHA-256 checksum matched: ${calculatedChecksum.slice(0, 16)}...)`);
  } else {
    console.log('ℹ️ Notice: Legacy backup format detected (checksum absent). Proceeding with structural validation.');
  }

  // --------------------------------------------------------------------------
  // 3. Connect to Target Database
  // --------------------------------------------------------------------------
  console.log(`\nConnecting to target database: ${LOCAL_URI.replace(/\/\/[^@]+@/, '//***:***@')}...`);
  const conn = await mongoose.createConnection(LOCAL_URI).asPromise();
  console.log(`Connected to target database '${conn.name}'.`);

  // --------------------------------------------------------------------------
  // 4. Create Pre-Restore Automatic Safeguard Snapshot
  // --------------------------------------------------------------------------
  console.log('\n--- Step 2: Creating Pre-Restore Safeguard Snapshot ---');
  const baseDataDir = path.join(__dirname, '..', 'data');
  const safeguardDir = path.join(baseDataDir, 'safeguards');
  if (!fs.existsSync(safeguardDir)) {
    fs.mkdirSync(safeguardDir, { recursive: true });
  }

  const safeguardFilename = `MDA_RESTORE_SAFEGUARD_${Date.now()}.json`;
  const safeguardPath = path.join(safeguardDir, safeguardFilename);

  let safeguardWritten = false;
  try {
    const existingCollections = await conn.db.listCollections().toArray();
    const existingTables = {};
    const existingCounts = {};
    let existingTotal = 0;

    for (const c of existingCollections) {
      if (c.name.startsWith('system.')) continue;
      const docs = await conn.db.collection(c.name).find({}).toArray();
      existingTables[c.name] = docs.map(serializeBson);
      existingCounts[c.name] = docs.length;
      existingTotal += docs.length;
    }

    const existingFiles = collectFiles(baseDataDir);
    const safeguardPayload = sha256(JSON.stringify({ tables: existingTables, files: existingFiles }));

    const safeguardData = {
      manifest: {
        backupVersion: '2.1.0',
        type: 'PRE_RESTORE_SAFEGUARD',
        timestamp: new Date().toISOString(),
        database: conn.name,
        collections: existingCounts,
        totalRecords: existingTotal,
        totalFiles: existingFiles.length,
        payloadChecksum: safeguardPayload
      },
      tables: existingTables,
      files: existingFiles
    };

    fs.writeFileSync(safeguardPath, JSON.stringify(safeguardData, null, 2), 'utf-8');

    // Verify safeguard file on disk before allowing any deletion
    const verifySafeguardRaw = fs.readFileSync(safeguardPath, 'utf-8');
    const verifySafeguard = JSON.parse(verifySafeguardRaw);
    if (!verifySafeguard || !verifySafeguard.tables) {
      throw new Error('Safeguard verification failed: written safeguard file is unreadable.');
    }
    safeguardWritten = true;
    console.log(`🛡️ Safeguard created and verified: ${safeguardPath}`);
    console.log(`   Captured ${existingTotal} records and ${existingFiles.length} documents prior to restore.`);
  } catch (safeguardErr) {
    await conn.close();
    throw new Error(`CRITICAL ABORT: Unable to create verified pre-restore safeguard snapshot: ${safeguardErr.message}\nNo changes were made to the database.`);
  }

  if (!safeguardWritten) {
    await conn.close();
    throw new Error('CRITICAL ABORT: Safeguard snapshot unconfirmed. Halting restore immediately.');
  }

  // --------------------------------------------------------------------------
  // 5. Execute Destructive Restore With Error Trapping
  // --------------------------------------------------------------------------
  console.log('\n--- Step 3: Restoring Database Collections ---');
  let restoredRecordsCount = 0;
  const restoredCollections = [];

  try {
    for (const [colName, rawDocs] of Object.entries(backup.tables)) {
      if (!Array.isArray(rawDocs)) continue;

      // Drop existing collection records
      await conn.db.collection(colName).deleteMany({});

      if (rawDocs.length > 0) {
        const deserializedDocs = rawDocs.map(deserializeBson);
        await conn.db.collection(colName).insertMany(deserializedDocs);
      }

      restoredRecordsCount += rawDocs.length;
      restoredCollections.push(colName);
      console.log(`✓ ${colName}: restored ${rawDocs.length} records`);
    }

    // ------------------------------------------------------------------------
    // 6. Restore Physical Documents & Uploads
    // ------------------------------------------------------------------------
    let restoredFilesCount = 0;
    if (backup.files && Array.isArray(backup.files)) {
      console.log('\n--- Step 4: Restoring Physical Documents & Uploads ---');
      for (const f of backup.files) {
        if (!f.relativePath || !f.dataBase64) continue;

        // Path traversal guard
        const sanitizedRel = path.normalize(f.relativePath).replace(/^(\.\.[\/\\])+/, '');
        const targetFilePath = path.join(baseDataDir, sanitizedRel);
        const parentDir = path.dirname(targetFilePath);

        if (!fs.existsSync(parentDir)) {
          fs.mkdirSync(parentDir, { recursive: true });
        }

        const fileBuffer = Buffer.from(f.dataBase64, 'base64');
        fs.writeFileSync(targetFilePath, fileBuffer);

        // Verify SHA-256 of restored file
        const writtenSha = sha256(fileBuffer);
        if (f.sha256 && writtenSha !== f.sha256) {
          console.warn(`⚠️ Warning: Restored file ${sanitizedRel} checksum mismatch (${writtenSha} vs ${f.sha256})`);
        } else {
          restoredFilesCount++;
        }
      }
      console.log(`✓ Restored and verified ${restoredFilesCount} physical documents/attachments`);
    }

    await conn.close();

    console.log('\n========================================================================');
    console.log('✅ DATABASE RESTORATION COMPLETED SUCCESSFULLY!');
    console.log(`📊 Restored Records: ${restoredRecordsCount} across ${restoredCollections.length} collections`);
    console.log(`📎 Restored Files:   ${restoredFilesCount} files`);
    console.log(`🛡️ Safeguard File:   ${safeguardPath}`);
    console.log('========================================================================\n');
    process.exit(0);

  } catch (restoreErr) {
    await conn.close().catch(() => {});
    console.error('\n❌ RESTORE OPERATION FAILED MIDWAY!');
    console.error(`Error details: ${restoreErr.message}`);
    console.error('\n🚨 EMERGENCY RECOVERY INSTRUCTIONS:');
    console.error(`Your pre-restore safeguard snapshot is intact and untouched at:`);
    console.error(`--> ${safeguardPath}`);
    console.error(`To recover your previous database state, run:`);
    console.error(`--> node server/scripts/offline_restore.js "${safeguardPath}"`);
    console.error('========================================================================\n');
    process.exit(1);
  }
})().catch(err => {
  console.error('\n❌ Restore Terminated:', err.message);
  process.exit(1);
});
