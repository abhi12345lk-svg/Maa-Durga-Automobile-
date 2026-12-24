const mongoose = require('mongoose');

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/maa_durga_automobile');
  
  // Load models
  require('../models/Vehicle');
  require('../models/VehicleRepair');
  require('../models/VehicleSale');
  require('../models/Part');
  
  const { reconcileVehicleRepairCost } = require('../services/financialService');
  
  const v = await reconcileVehicleRepairCost('CG 04 NK 5566');
  console.log('RECONCILED VEHICLE:', {
    reg: v.registrationNumber,
    name: v.name,
    status: v.status,
    lifecycle_stage: v.lifecycle_stage,
    repairCost: v.repairCost,
    totalCost: v.totalCost,
    sellingPrice: v.sellingPrice,
    expected_profit: v.expected_profit
  });
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
