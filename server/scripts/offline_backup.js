/**
 * Offline One-Click Backup Script for Maa Durga Automobile ERP
 * Phase 3C.7 Enterprise-Grade Desktop Implementation
 * 
 * Capabilities:
 * - Preserves MongoDB BSON types (ObjectId, Date) via MongoDB Extended JSON ($oid, $date).
 * - Archives physical filesystem attachments (data/uploads, data/documents) as base64 with SHA-256.
 * - Generates comprehensive manifest with component checksums and overall payload signature.
 * - Prevents accidental file overwriting.
 * - Writes atomically via temporary file and validates written bundle integrity before success.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');

const LOCAL_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/maa_durga_automobile';

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Serialize document structures preserving MongoDB BSON types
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
 * Scan and archive uploaded documents and images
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
          const hash = sha256(buf);
          fileEntries.push({
            relativePath,
            size: buf.length,
            sha256: hash,
            dataBase64: buf.toString('base64')
          });
        }
      }
    }
    scan(dirPath);
  }

  return fileEntries;
}

(async () => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const customTarget = process.argv[2];
  const backupFolder = path.join(__dirname, '..', 'Backups');

  if (!fs.existsSync(backupFolder)) {
    fs.mkdirSync(backupFolder, { recursive: true });
  }

  const backupFile = customTarget ? path.resolve(customTarget) : path.join(backupFolder, `MaaDurga_Backup_${timestamp}.json`);

  // Guard against overwriting an existing backup file
  if (fs.existsSync(backupFile)) {
    throw new Error(`Target backup file already exists: ${backupFile}\nExisting backups cannot be overwritten. Please choose a different filename.`);
  }

  // Ensure destination directory is accessible
  const targetDir = path.dirname(backupFile);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  console.log('========================================================================');
  console.log('📦 MAA DURGA AUTOMOBILE — OFFLINE COMPREHENSIVE BACKUP UTILITY');
  console.log('========================================================================');
  console.log(`Target Destination: ${backupFile}`);
  console.log(`Connecting to database: ${LOCAL_URI.replace(/\/\/[^@]+@/, '//***:***@')}...`);

  const conn = await mongoose.createConnection(LOCAL_URI).asPromise();
  console.log(`Connected to database '${conn.name}'.`);

  console.log('\n--- Exporting Collections (BSON Preserved) ---');
  const collections = await conn.db.listCollections().toArray();
  const serializedTables = {};
  const collectionCounts = {};
  let totalRecords = 0;

  for (const c of collections) {
    if (c.name.startsWith('system.')) continue;
    const docs = await conn.db.collection(c.name).find({}).toArray();
    serializedTables[c.name] = docs.map(serializeBson);
    collectionCounts[c.name] = docs.length;
    totalRecords += docs.length;
    console.log(`✓ ${c.name}: ${docs.length} records exported`);
  }

  console.log('\n--- Archiving Business Documents & Uploads ---');
  const baseDataDir = path.join(__dirname, '..', 'data');
  const files = collectFiles(baseDataDir);
  console.log(`✓ Archived ${files.length} physical files (documents & vehicle uploads)`);

  const manifestFiles = files.map(f => ({
    relativePath: f.relativePath,
    size: f.size,
    sha256: f.sha256
  }));

  const payloadSignature = sha256(JSON.stringify({ tables: serializedTables, files }));

  const backupData = {
    manifest: {
      backupVersion: '2.1.0',
      format: 'BSON_EJSON+FILES',
      timestamp: new Date().toISOString(),
      database: conn.name,
      collections: collectionCounts,
      files: manifestFiles,
      totalRecords,
      totalFiles: files.length,
      payloadChecksum: payloadSignature
    },
    tables: serializedTables,
    files
  };

  await conn.close();

  console.log('\n--- Writing & Verifying Backup File ---');
  const tempPath = `${backupFile}.tmp_${Date.now()}`;
  fs.writeFileSync(tempPath, JSON.stringify(backupData, null, 2), 'utf-8');

  // Verify written file integrity before committing
  const writtenRaw = fs.readFileSync(tempPath, 'utf-8');
  const parsed = JSON.parse(writtenRaw);
  const verifySignature = sha256(JSON.stringify({ tables: parsed.tables, files: parsed.files }));

  if (verifySignature !== payloadSignature) {
    fs.unlinkSync(tempPath);
    throw new Error('Integrity verification failed! Checksum mismatch between memory payload and written disk file.');
  }

  // Atomic rename to target destination
  fs.renameSync(tempPath, backupFile);

  const stats = fs.statSync(backupFile);
  console.log('========================================================================');
  console.log('✅ BACKUP COMPLETED & VERIFIED SUCCESSFULLY!');
  console.log(`📁 Saved File:      ${backupFile}`);
  console.log(`📦 File Size:       ${(stats.size / 1024).toFixed(2)} KB`);
  console.log(`📊 Total Records:   ${totalRecords} (across ${Object.keys(collectionCounts).length} collections)`);
  console.log(`📎 Total Files:     ${files.length} physical documents/attachments`);
  console.log(`🔒 Payload SHA-256: ${payloadSignature}`);
  console.log('💡 Tip: You can safely copy this file to a USB / Pen Drive for offline storage.');
  console.log('========================================================================\n');

  process.exit(0);
})().catch(err => {
  console.error('\n❌ Backup Failed:', err.message);
  process.exit(1);
});
