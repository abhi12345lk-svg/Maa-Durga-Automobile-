const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function backupDB() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(__dirname, '../../backups/mongodb_backup_' + timestamp);
  
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  try {
    console.log('Connecting to MongoDB Atlas for backup...');
    await mongoose.connect(process.env.MONGODB_URI);
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    
    const manifest = {
      timestamp: new Date().toISOString(),
      databaseName: mongoose.connection.name,
      collectionsCount: collections.length,
      collections: {}
    };

    for (const col of collections) {
      const colName = col.name;
      const docs = await db.collection(colName).find({}).toArray();
      const filePath = path.join(backupDir, `${colName}.json`);
      fs.writeFileSync(filePath, JSON.stringify(docs, null, 2), 'utf8');
      manifest.collections[colName] = {
        recordCount: docs.length,
        file: `${colName}.json`,
        sizeBytes: fs.statSync(filePath).size
      };
      console.log(`✓ Backed up "${colName}": ${docs.length} records`);
    }

    fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    console.log(`\n🎉 MongoDB Atlas Backup completed successfully at:\n${backupDir}`);
    await mongoose.disconnect();
    return backupDir;
  } catch (err) {
    console.error('Backup failed:', err);
    process.exit(1);
  }
}

backupDB();
