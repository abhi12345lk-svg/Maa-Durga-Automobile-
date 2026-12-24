const mongoose = require('mongoose');

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/maa_durga_automobile');
  const purchases = await mongoose.connection.db.collection('vehiclepurchases').find().toArray();
  const vehicles = await mongoose.connection.db.collection('vehicles').find().toArray();
  console.log('PURCHASES:');
  purchases.forEach(p => {
    console.log({
      id: p.purchaseId,
      vehicleName: p.vehicleName,
      make: p.make,
      model: p.model,
      reg: p.registrationNumber,
      seller: p.sellerName
    });
  });
  console.log('VEHICLES:');
  vehicles.forEach(v => {
    console.log({
      id: v.vehicleId,
      name: v.name,
      make: v.make,
      model: v.model,
      reg: v.registrationNumber,
      seller: v.sellerName,
      sellingPrice: v.sellingPrice,
      totalCost: v.totalCost,
      profit: v.expected_profit
    });
  });
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
