const Vehicle = require('../models/Vehicle');
const VehicleSale = require('../models/VehicleSale');
const RtoRecord = require('../models/RtoRecord');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoAgentPayout = require('../models/RtoAgentPayout');

const cleanReg = (value) => String(value || '').trim().toUpperCase();

const shopPaidFile = (record) => {
  if (record.serviceType === 'Challan' && (record.challanPaidBy === 'Seller' || record.challanPaidBy === 'Buyer')) {
    return false;
  }
  if (record.paymentStatus === 'Rejected' || record.paymentStatus === 'Refunded') return false;
  return true;
};

const fileAmount = (record) => Number(record.totalCost || (Number(record.amountPaidToAgent || 0) + Number(record.govtFee || 0)));

// Every rupee already typed against this plate: RTO files the shop paid,
// ownership-transfer fees, and agent-diary lines.
const sumRtoSpend = async (registrationNumber) => {
  const reg = cleanReg(registrationNumber);
  const empty = { registrationNumber: reg, files: 0, transferFees: 0, diary: 0, total: 0 };
  if (!reg) return empty;

  const [records, transfers, payouts] = await Promise.all([
    RtoRecord.find({ registrationNumber: reg }),
    OwnershipTransfer.find({ registrationNumber: reg }),
    RtoAgentPayout.find({ 'vehicleBreakdowns.registrationNumber': reg })
  ]);

  let files = 0;
  records.forEach((record) => {
    if (shopPaidFile(record)) files += fileAmount(record);
  });

  let transferFees = 0;
  transfers.forEach((transfer) => {
    transferFees += Number(transfer.agentFee || 0) + Number(transfer.rtoGovtFee || 0);
  });

  const linkedPayoutIds = new Set(records.map((record) => record.payoutId).filter(Boolean));
  let diary = 0;
  payouts.forEach((payout) => {
    if (linkedPayoutIds.has(payout.payoutId)) return;
    (payout.vehicleBreakdowns || []).forEach((line) => {
      if (cleanReg(line.registrationNumber) === reg) diary += Number(line.total || 0);
    });
  });

  return { registrationNumber: reg, files, transferFees, diary, total: files + transferFees + diary };
};

const isSold = async (vehicle, reg) => {
  const sale = await VehicleSale.findOne({
    $or: [
      { registrationNumber: reg },
      { registrationNo: reg },
      ...(vehicle.vehicleId ? [{ vehicleId: vehicle.vehicleId }] : [])
    ],
    status: { $ne: 'Cancelled' }
  });
  return Boolean(
    sale ||
    vehicle.status === 'Sold' ||
    vehicle.status === 'Delivered' ||
    vehicle.lifecycle_stage === 'SOLD' ||
    vehicle.lifecycle_stage === 'DELIVERED'
  );
};

// Writes the running RTO total onto the car and folds it into landed cost
// while the car is still in stock. A sold car keeps its historical cost.
const syncVehicleRtoCost = async (registrationNumber) => {
  const spend = await sumRtoSpend(registrationNumber);
  if (!spend.registrationNumber) return spend;

  const vehicle = await Vehicle.findOne({
    $or: [
      { registrationNumber: spend.registrationNumber },
      { registration_no: spend.registrationNumber }
    ]
  });
  if (!vehicle) return { ...spend, saved: false };

  const previousRto = Number(vehicle.rtoCost || 0);
  vehicle.rtoCost = spend.total;
  vehicle.rto_cost = spend.total;

  if (!(await isSold(vehicle, spend.registrationNumber))) {
    const purchase = Number(vehicle.purchaseCost || vehicle.purchase_price || vehicle.purchase_cost || 0);
    const repair = Number(vehicle.repairCost || 0);
    const challan = Number(vehicle.challanCost || 0);
    const docs = Number(vehicle.documentationCost || 0);
    const transport = Number(vehicle.transportationCost || 0);
    const labour = Number(vehicle.labourCost || 0);
    const other = Number(vehicle.otherCost || 0);
    const componentBase = purchase + repair + challan + docs + transport + labour + other;
    const base = componentBase > 0
      ? componentBase
      : Math.max(0, Number(vehicle.totalCost || 0) - previousRto);
    vehicle.totalCost = base + spend.total;
    vehicle.total_cost = vehicle.totalCost;
    const selling = Number(vehicle.sellingPrice || vehicle.price || vehicle.selling_price || 0);
    if (selling > 0) {
      vehicle.expected_profit = selling - vehicle.totalCost;
      vehicle.profit = vehicle.expected_profit;
    }
  }

  await vehicle.save();
  return { ...spend, saved: true, vehicleId: vehicle.vehicleId };
};

const syncMany = async (regs) => {
  const unique = [...new Set((regs || []).map(cleanReg).filter(Boolean))];
  const totals = {};
  for (const reg of unique) {
    const spend = await syncVehicleRtoCost(reg);
    totals[reg] = spend.total;
  }
  return totals;
};

module.exports = { sumRtoSpend, syncVehicleRtoCost, syncMany };
