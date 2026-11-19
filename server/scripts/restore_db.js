const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function restoreDB(backupFolder) {
  if (!backupFolder) {
    console.error('Usage: node restore_db.js <backup_folder_path>');
    process.exit(1);
  }

  const resolvedDir = path.resolve(backupFolder);
  if (!fs.existsSync(resolvedDir)) {
    console.error('Backup folder not found:', resolvedDir);
    process.exit(1);
  }

  try {
    console.log(`Connecting to MongoDB Atlas to restore from ${resolvedDir}...`);
    await mongoose.connect(process.env.MONGODB_URI);
    const db = mongoose.connection.db;

    const files = fs.readdirSync(resolvedDir).filter(f => f.endsWith('.json') && f !== 'manifest.json');
    for (const file of files) {
      const colName = path.basename(file, '.json');
      const data = JSON.parse(fs.readFileSync(path.join(resolvedDir, file), 'utf8'));
      if (Array.isArray(data) && data.length > 0) {
        console.log(`Restoring ${data.length} records into "${colName}"...`);
        for (const doc of data) {
          const filter = doc._id ? { _id: doc._id } : { id: doc.id };
          await db.collection(colName).replaceOne(filter, doc, { upsert: true });
        }
        console.log(`✓ Restored "${colName}"`);
      } else {
        console.log(`- "${colName}" is empty, skipped.`);
      }
    }

    console.log('\n🎉 MongoDB restore completed successfully.');
    await mongoose.disconnect();
  } catch (err) {
    console.error('Restore error:', err);
    process.exit(1);
  }
}

const targetFolder = process.argv[2] || path.join(__dirname, '../../backups/mongodb_backup_2026-11-19T06-54-53-825Z');
restoreDB(targetFolder);
