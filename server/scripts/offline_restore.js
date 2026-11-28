/**
 * Offline Restore Script for Maa Durga Automobile ERP
 * Restores collections and documents from a selected backup JSON file.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const LOCAL_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/maa_durga_automobile';
const targetFile = process.argv[2];

if (!targetFile || !fs.existsSync(targetFile)) {
  console.error('❌ Error: Backup file not specified or not found.');
  console.log('Usage: node offline_restore.js <path-to-backup.json>');
  process.exit(1);
}

(async () => {
  console.log(`Reading backup file: ${targetFile}...`);
  const raw = fs.readFileSync(targetFile, 'utf-8');
  const backup = JSON.parse(raw);

  if (!backup.tables) {
    throw new Error('Invalid backup file format: missing tables');
  }

  console.log(`Connecting to local showroom database...`);
  const conn = await mongoose.createConnection(LOCAL_URI).asPromise();

  // 1. Create automatic safeguard backup before touching current data
  const safeguardDir = path.join(__dirname, '..', 'data', 'safeguards');
  if (!fs.existsSync(safeguardDir)) {
    fs.mkdirSync(safeguardDir, { recursive: true });
  }
  const safeguardFile = path.join(safeguardDir, `MDA_RESTORE_SAFEGUARD_${Date.now()}.json`);
  const currentCollections = await conn.db.listCollections().toArray();
  const safeguardData = {
    timestamp: new Date().toISOString(),
    sourceDatabase: conn.name,
    tables: {}
  };
  for (const c of currentCollections) {
    if (!c.name.startsWith('system.')) {
      safeguardData.tables[c.name] = await conn.db.collection(c.name).find({}).toArray();
    }
  }
  fs.writeFileSync(safeguardFile, JSON.stringify(safeguardData, null, 2), 'utf-8');
  console.log(`🛡️ Pre-restore safeguard snapshot created: ${path.basename(safeguardFile)}`);

  console.log(`\nRestoring collections...`);
  for (const [colName, docs] of Object.entries(backup.tables)) {
    await conn.db.collection(colName).deleteMany({});
    if (docs.length > 0) {
      await conn.db.collection(colName).insertMany(docs);
    }
    console.log(`- ${colName}: restored ${docs.length} records`);
  }

  await conn.close();
  console.log('\n========================================================================');
  console.log('✅ DATABASE RESTORED SUCCESSFULLY!');
  console.log('========================================================================\n');
  process.exit(0);
})().catch(err => {
  console.error('❌ Restore Failed:', err.message);
  process.exit(1);
});
