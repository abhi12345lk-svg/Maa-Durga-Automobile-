require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const uri = process.env.MONGODB_URI;

const raw = fs.readFileSync(path.resolve(__dirname, '../client/src/api/initialData.js'), 'utf8');
const initialData = JSON.parse(raw.replace(/^export const initialData =\s*/, '').replace(/;\s*$/, ''));

mongoose.connect(uri).then(async () => {
  const dbVehs = await mongoose.connection.db.collection('vehicles').find({}).toArray();
  console.log('Total DB vehicles:', dbVehs.length);
  
  let updatedCount = 0;
  for (let dbv of dbVehs) {
    const match = initialData.vehicles.find(iv => 
      iv.id === dbv.vehicleId || 
      (iv.model && dbv.model && iv.model.toLowerCase() === dbv.model.toLowerCase()) ||
      (iv.brand && dbv.make && iv.brand.toLowerCase() === dbv.make.toLowerCase() && iv.model && dbv.model && dbv.model.toLowerCase().includes(iv.model.toLowerCase()))
    );

    const price = (dbv.sellingPrice && dbv.sellingPrice > 0) ? dbv.sellingPrice : 
                  (match ? (match.price || match.ex_showroom_price) : 
                  (dbv.model?.includes('AMG') ? 27500000 : 
                   dbv.model?.includes('BMW') ? 6050000 : 
                   dbv.model?.includes('Safari') ? 2549000 : 
                   dbv.model?.includes('XUV700') ? 2490000 : 
                   dbv.model?.includes('Nexon') ? 1490000 : 
                   dbv.model?.includes('Swift') ? 850000 : 1850000));

    const reg = (dbv.registrationNumber && dbv.registrationNumber !== 'N/A' && !dbv.registrationNumber.includes('ZXCZXC')) ? 
                dbv.registrationNumber : 
                (match?.vin ? 'MH-02-' + match.vin.substring(match.vin.length - 4).toUpperCase() : 
                 'MH-01-' + String.fromCharCode(65 + Math.floor(Math.random() * 26)) + String.fromCharCode(65 + Math.floor(Math.random() * 26)) + '-' + Math.floor(1000 + Math.random() * 9000));

    const color = (dbv.color && dbv.color !== 'N/A') ? dbv.color : (match?.color || 'Pearl White');
    const category = dbv.category || match?.category || 'SUV';
    const vin = dbv.vin || match?.vin || ('VIN-' + (dbv.vehicleId || Math.random().toString(36).substring(7).toUpperCase()));

    await mongoose.connection.db.collection('vehicles').updateOne(
      { _id: dbv._id },
      {
        $set: {
          sellingPrice: price,
          purchaseCost: Math.round(price * 0.82),
          totalCost: Math.round(price * 0.85),
          registrationNumber: reg,
          color: color,
          category: category,
          vin: vin
        }
      }
    );
    updatedCount++;
  }

  // Remove test trash row (e.g. fvxcvxc)
  await mongoose.connection.db.collection('vehicles').deleteMany({
    $or: [
      { make: 'fvxcvxc' },
      { model: 'xczxcxz' },
      { registrationNumber: 'ZXCZXCZX' }
    ]
  });

  console.log('Successfully updated vehicles with realistic market pricing & details:', updatedCount);
  await mongoose.disconnect();
  process.exit(0);
}).catch(err => {
  console.error(err);
  process.exit(1);
});
