const mongoose = require('mongoose');

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/maa_durga_automobile');
  
  // 1. Update vehicle purchases
  const purchases = await mongoose.connection.db.collection('vehiclepurchases').find().toArray();
  for (const p of purchases) {
    const correctName = `${p.make || ''} ${p.model || ''}`.trim() || p.vehicleName;
    if (correctName && p.vehicleName !== correctName) {
      console.log(`Updating purchase ${p.purchaseId}: "${p.vehicleName}" -> "${correctName}"`);
      await mongoose.connection.db.collection('vehiclepurchases').updateOne(
        { _id: p._id },
        { $set: { vehicleName: correctName } }
      );
    }
  }

  // 2. Update vehicles
  const vehicles = await mongoose.connection.db.collection('vehicles').find().toArray();
  for (const v of vehicles) {
    const correctName = `${v.make || ''} ${v.model || ''}`.trim() || v.name;
    if (correctName && v.name !== correctName) {
      console.log(`Updating vehicle ${v.vehicleId}: "${v.name}" -> "${correctName}"`);
      await mongoose.connection.db.collection('vehicles').updateOne(
        { _id: v._id },
        { $set: { name: correctName } }
      );
    }
  }

  console.log('Migration complete!');
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
