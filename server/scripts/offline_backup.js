/**
 * Offline One-Click Backup Script for Maa Durga Automobile ERP
 * Exports all local database collections and documents into a timestamped JSON file.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const LOCAL_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/maa_durga_automobile';

(async () => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const customTarget = process.argv[2];
  const backupFolder = path.join(__dirname, '..', 'Backups');
  if (!fs.existsSync(backupFolder)) {
    fs.mkdirSync(backupFolder, { recursive: true });
  }

  const backupFile = customTarget || path.join(backupFolder, `MaaDurga_Backup_${timestamp}.json`);
  console.log('Connecting to local showroom database...');
  const conn = await mongoose.createConnection(LOCAL_URI).asPromise();

  const collections = await conn.db.listCollections().toArray();
  const backupData = {
    metadata: {
      showroom: 'Maa Durga Automobile — Raipur (C.G.)',
      timestamp: new Date().toISOString(),
      backupVersion: '2.0.0'
    },
    tables: {}
  };

  let totalDocs = 0;
  for (const c of collections) {
    const docs = await conn.db.collection(c.name).find({}).toArray();
    backupData.tables[c.name] = docs;
    totalDocs += docs.length;
    console.log(`- ${c.name}: ${docs.length} records`);
  }

  fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2), 'utf-8');
  await conn.close();

  console.log('\n========================================================================');
  console.log('✅ BACKUP COMPLETED SUCCESSFULLY!');
  console.log(`📁 File Saved: ${backupFile}`);
  console.log(`📊 Total Records: ${totalDocs}`);
  console.log('💡 Tip: You can copy this file to your USB / Pen Drive for safe keeping.');
  console.log('========================================================================\n');
  process.exit(0);
})().catch(err => {
  console.error('❌ Backup Failed:', err.message);
  process.exit(1);
});
