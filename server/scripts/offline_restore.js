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
