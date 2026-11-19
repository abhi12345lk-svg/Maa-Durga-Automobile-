const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function fix() {
  await mongoose.connect(process.env.MONGODB_URI);
  const r1 = await mongoose.connection.collection('staffs').updateMany(
    { name: /Julian/i },
    { $set: { name: 'Rajesh Sharma', email: 'rajesh@maadurgaauto.in', role: 'Sales General Manager' } }
  );
  console.log('Fixed staff records:', r1.modifiedCount);

  const r2 = await mongoose.connection.collection('users').updateMany(
    { name: /Julian/i },
    { $set: { name: 'Rajesh Sharma', email: 'rajesh@maadurgaauto.in' } }
  );
  console.log('Fixed user records:', r2.modifiedCount);

  const r3 = await mongoose.connection.collection('testdrives').updateMany(
    { executiveName: /Julian/i },
    { $set: { executiveName: 'Rajesh Sharma' } }
  );
  console.log('Fixed test drive records:', r3.modifiedCount);

  await mongoose.connection.close();
}

fix().catch(console.error);
