const mongoose = require('mongoose');
const crypto = require('crypto');
const Part = require('../models/Part');
const Vehicle = require('../models/Vehicle');
const Payment = require('../models/Payment');
const LedgerEntry = require('../models/LedgerEntry');
const VehicleSale = require('../models/VehicleSale');
const VehicleRepair = require('../models/VehicleRepair');

// 1. Generate standard EMI schedule
exports.generateEmiSchedule = (loanAmount, tenureMonths, ratePercent = 12, startDate = new Date(), dueDay = 5) => {
  const tenure = Number(tenureMonths || 12);
  const principal = Number(loanAmount || 0);
  const rate = Number(ratePercent || 12);

  // Total Interest = Principal * (Rate/100) * (Tenure/12)
  const totalInterest = Math.round(principal * (rate / 100) * (tenure / 12));
  const totalPayable = principal + totalInterest;
  const baseEmi = Math.round(totalPayable / tenure);

  const schedule = [];
  const start = new Date(startDate);

  for (let i = 1; i <= tenure; i++) {
    const dueDate = new Date(start.getFullYear(), start.getMonth() + i, dueDay);
    schedule.push({
      emiNumber: i,
      dueDate,
      amount: i === tenure ? (totalPayable - (baseEmi * (tenure - 1))) : baseEmi,
      paidAmount: 0,
      status: 'Pending',
      receiptNo: '',
      penaltyApplied: 0
    });
  }

  return {
    totalPayable,
    emiAmount: baseEmi,
    schedule
  };
};

const ALLOWED_GRACE = [30, 50, 90];

const daysPastDue = (dueDate, today = new Date()) => {
  const due = new Date(dueDate);
  const now = new Date(today);
  if (Number.isNaN(due.getTime())) return 0;
  due.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.floor((now.getTime() - due.getTime()) / 86400000);
};

// After the account's own grace (30, 50 or 90 days) an unpaid EMI is marked
// Overdue so a notice can be raised. No money is written here. The charge is
// added only when someone marks that EMI as bounced.
exports.applyGracePenalty = (account) => {
  if (!account || account.accountClosedStatus === 'Closed' || account.accountClosedStatus === 'Settled') {
    return false;
  }
  const grace = ALLOWED_GRACE.includes(Number(account.graceDays)) ? Number(account.graceDays) : 30;
  const schedule = Array.isArray(account.emiSchedule) ? account.emiSchedule : [];
  let changed = false;

  schedule.forEach((inst) => {
    if (!inst || inst.status === 'Paid' || inst.status === 'Bounced' || inst.status === 'Overdue') return;
    if (daysPastDue(inst.dueDate) < grace) return;
    if (inst.status === 'Pending' || inst.status === 'Partial') {
      inst.status = 'Overdue';
      changed = true;
    }
  });

  return changed;
};

exports.sweepGracePenalties = async (accounts) => {
  for (const account of accounts || []) {
    if (exports.applyGracePenalty(account)) await account.save();
  }
};

// 2. Customer Ledger Recording Helper (Atomic running balance calculation)
exports.recordLedgerTransaction = async ({
  customerId,
  customerName,
  customerPhone = '',
  transactionType, // 'DEBIT' or 'CREDIT'
  category,        // 'VEHICLE_SALE', 'DOWN_PAYMENT', 'EMI_PAYMENT', etc.
  amount,
  referenceNo,
  vehicleId = '',
  vehicleRegNo = '',
  paymentMode = 'Cash',
  notes = '',
  loggedBy = 'Admin'
}) => {
  if (!customerId || !transactionType || !amount || amount <= 0) return null;

  // Find latest entry for this customer to get previous balance
  const lastEntry = await LedgerEntry.findOne({ customerId }).sort({ date: -1, createdAt: -1 });
  const prevBalance = lastEntry ? Number(lastEntry.runningBalance || 0) : 0;

  const debit = transactionType === 'DEBIT' ? Number(amount) : 0;
  const credit = transactionType === 'CREDIT' ? Number(amount) : 0;
  const runningBalance = prevBalance + debit - credit;

  const count = await LedgerEntry.countDocuments();
  const ledgerId = `MDA-LED-${(count + 1).toString().padStart(4, '0')}-${Math.floor(100 + Math.random() * 900)}`;

  const entry = await LedgerEntry.create({
    ledgerId,
    customerId,
    customerName: customerName.trim(),
    customerPhone: customerPhone.trim(),
    transactionType,
    category,
    referenceNo,
    debitAmount: debit,
    creditAmount: credit,
    runningBalance,
    vehicleId,
    vehicleRegNo,
    paymentMode,
    notes,
    loggedBy
  });

  return entry;
};

// 3. Process EMI collection with Partial Payment support
exports.processEmiCollection = async ({
  accountDoc,       // FinanceAccount or LoanRecord instance
  amountPaid,       // Cash/UPI received
  paymentMode = 'Cash',
  penalty = 0,
  transactionRef = '',
  note = '',
  recordedBy = 'Admin'
}) => {
  const collectionAmount = Number(amountPaid);
  if (!collectionAmount || collectionAmount <= 0) {
    throw new Error('Valid positive payment amount required');
  }

  if (accountDoc.accountClosedStatus === 'Closed') {
    throw new Error('This account is already closed. No further dues can be collected.');
  }

  const receiptNo = `MDA-REC-${Date.now().toString().slice(-6)}`;
  let remainingAllocation = collectionAmount;

  // Add penalty to account if specified
  if (penalty > 0) {
    accountDoc.penalty = (accountDoc.penalty || 0) + Number(penalty);
  }

  // Iterate over schedule to allocate money (oldest unpaid/partial first)
  if (Array.isArray(accountDoc.emiSchedule)) {
    for (const emi of accountDoc.emiSchedule) {
      if (remainingAllocation <= 0) break;

      const due = Number(emi.amount) - Number(emi.paidAmount || 0);
      if (due > 0) {
        if (remainingAllocation >= due) {
          emi.paidAmount = emi.amount;
          emi.status = 'Paid';
          emi.paymentDate = new Date();
          emi.receiptNo = receiptNo;
          remainingAllocation -= due;
        } else {
          // Partial Payment
          emi.paidAmount = (emi.paidAmount || 0) + remainingAllocation;
          emi.status = 'Partial';
          emi.paymentDate = new Date();
          emi.receiptNo = receiptNo;
          remainingAllocation = 0;
        }
      }
    }
  }

  // Push payment record in account payment history
  accountDoc.paymentHistory.push({
    paymentId: receiptNo,
    receiptNo,
    amount: collectionAmount,
    date: new Date(),
    paymentMode,
    transactionRef,
    note
  });

  accountDoc.emiPaymentDate = new Date();

  // Save account (pre-save hook recalculates totalPaid, outstandingAmount, and closes if 0)
  await accountDoc.save();

  // 1. Create centralized Payment In record
  const paymentRecord = await Payment.create({
    paymentId: receiptNo,
    receiptNo,
    direction: 'IN',
    paymentType: 'Payment In',
    category: accountDoc.loanType ? 'LOAN_EMI' : 'FINANCE_EMI',
    amount: collectionAmount,
    paymentMode,
    partyId: accountDoc.customerId || '',
    partyName: accountDoc.customer || accountDoc.customerName,
    partyType: 'Customer',
    vehicleId: accountDoc.vehicleId || '',
    vehicleRegNo: accountDoc.registrationNumber,
    vehicleName: accountDoc.vehicleName || '',
    referenceId: accountDoc.financeId || accountDoc.loanId,
    transactionRef,
    paymentDate: new Date(),
    status: 'Cleared',
    notes: `EMI Collection for ${accountDoc.registrationNumber}. ${note || ''}`,
    recordedBy
  });

  // 2. Post Credit to Customer Ledger
  if (accountDoc.customerId) {
    await exports.recordLedgerTransaction({
      customerId: accountDoc.customerId,
      customerName: accountDoc.customer || accountDoc.customerName,
      customerPhone: accountDoc.customerPhone || '',
      transactionType: 'CREDIT',
      category: accountDoc.loanType ? 'LOAN_ADVANCE' : 'EMI_PAYMENT',
      amount: collectionAmount,
      referenceNo: receiptNo,
      vehicleId: accountDoc.vehicleId || '',
      vehicleRegNo: accountDoc.registrationNumber,
      paymentMode,
      notes: `EMI Receipt #${receiptNo} for ${accountDoc.registrationNumber}`
    });
  }

  try {
    const { logActivity } = require('./activityLogger');
    logActivity({
      action: 'PAYMENT',
      module: accountDoc.loanType ? 'LOANS' : 'FINANCE',
      description: `Collected EMI payment of ₹${collectionAmount.toLocaleString('en-IN')} (Receipt #${receiptNo}) from ${accountDoc.customer || accountDoc.customerName} for ${accountDoc.registrationNumber}. Mode: ${paymentMode}.`,
      entityId: receiptNo,
      entityType: accountDoc.loanType ? 'LoanRecord' : 'FinanceAccount',
      severity: 'SUCCESS',
      metadata: { receiptNo, amount: collectionAmount, registrationNumber: accountDoc.registrationNumber }
    });
  } catch { }

  return {
    receiptNo,
    paymentRecord,
    account: accountDoc
  };
};

// Folds after-sale warranty into what was spent. The original purchase price stays as paid to the seller.
const foldWarrantyCost = (vehicle, warrantyCost) => {
  const previous = Number(vehicle?.warrantyCost || 0);
  const next = Math.max(0, Number(warrantyCost || 0));
  const purchaseCost = Number(vehicle?.purchaseCost || vehicle?.purchase_price || vehicle?.purchase_cost || 0);
  const components = purchaseCost
    + Number(vehicle?.repairCost || 0)
    + Number(vehicle?.challanCost || 0)
    + Number(vehicle?.documentationCost || 0)
    + Number(vehicle?.transportationCost || 0)
    + Number(vehicle?.labourCost || 0)
    + Number(vehicle?.otherCost || 0)
    + Number(vehicle?.rtoCost || vehicle?.rto_cost || 0);
  const stored = Number(vehicle?.totalCost || 0);
  const base = stored > 0 ? stored - previous : components;
  const totalCost = Math.max(0, base + next);
  return { purchaseCost, warrantyCost: next, totalCost };
};

exports.foldWarrantyCost = foldWarrantyCost;

exports.applyWarrantyToSoldVehicle = async (sale, session = null) => {
  if (!sale) return null;
  const reg = String(sale.registrationNumber || sale.registrationNo || '').toUpperCase().trim();
  if (!reg && !sale.vehicleId) return null;

  const vehicle = await Vehicle.findOne({
    $or: [
      ...(reg ? [{ registrationNumber: reg }, { registration_no: reg }] : []),
      ...(sale.vehicleId ? [{ vehicleId: sale.vehicleId }] : [])
    ]
  }).session(session);
  if (!vehicle) return null;

  const folded = foldWarrantyCost(vehicle, sale.warrantyClaimsCost);
  vehicle.warrantyCost = folded.warrantyCost;
  vehicle.totalCost = folded.totalCost;
  vehicle.total_cost = folded.totalCost;
  const selling = Number(sale.sellingPrice || sale.totalAmount || vehicle.sellingPrice || 0);
  const profit = Number(sale.adjustedNetProfit !== undefined ? sale.adjustedNetProfit : (selling - folded.totalCost));
  vehicle.expected_profit = profit;
  vehicle.profit = profit;
  await vehicle.save({ session });
  return vehicle;
};

// 4. Vehicle Repair Cost Reconciliation Helper
// Recalculates vehicle repair cost from active, non-warranty, non-cancelled workshop repairs
exports.reconcileVehicleRepairCost = async (registrationNumber, vehicleId, session = null) => {
  if (!registrationNumber && !vehicleId) return null;
  const regNoUpper = registrationNumber ? registrationNumber.toUpperCase().trim() : '';

  const vehicle = await Vehicle.findOne({
    $or: [
      ...(regNoUpper ? [{ registrationNumber: regNoUpper }, { registration_no: regNoUpper }] : []),
      ...(vehicleId ? [{ vehicleId }] : [])
    ]
  }).session(session);

  if (!vehicle) return null;

  // Check if this vehicle is sold or customer-owned: warranty repairs do not alter pre-sale landed cost
  const existingSale = await VehicleSale.findOne({
    $or: [
      ...(regNoUpper ? [{ registrationNumber: regNoUpper }, { registrationNo: regNoUpper }] : []),
      ...(vehicle.vehicleId ? [{ vehicleId: vehicle.vehicleId }] : [])
    ],
    status: { $ne: 'Cancelled' }
  }).session(session);

  const isSoldOrCustomerOwned = Boolean(
    existingSale ||
    vehicle.status === 'Sold' ||
    vehicle.status === 'Delivered' ||
    vehicle.lifecycle_stage === 'SOLD' ||
    vehicle.lifecycle_stage === 'DELIVERED'
  );

  if (isSoldOrCustomerOwned) {
    return vehicle;
  }

  // Query strictly active PRE-DELIVERY REFURBISHMENT repairs for this vehicle
  // Phase 3C.3: Customer workshop repairs and Warranty claims MUST NEVER alter vehicle landed cost!
  const activeRepairs = await VehicleRepair.find({
    $or: [
      ...(regNoUpper ? [{ registrationNumber: regNoUpper }] : []),
      ...(vehicle.vehicleId ? [{ vehicleId: vehicle.vehicleId }] : [])
    ],
    $and: [
      {
        $or: [
          { workflowType: 'PRE_DELIVERY_REFURBISHMENT' },
          { workflowType: { $exists: false }, repairType: 'Pre-Delivery Refurbishment' }
        ]
      },
      { isWarrantyClaim: { $ne: true } },
      { repairType: { $ne: 'Warranty Claim (After-Sale Complaint)' } },
      { repairStatus: { $ne: 'Cancelled' } },
      { status: { $ne: 'Cancelled' } }
    ]
  }).session(session);

  let totalActualRepairs = 0;
  for (const r of activeRepairs) {
    totalActualRepairs += Number(r.totalRepairCost || 0);
  }

  vehicle.repairCost = totalActualRepairs;

  // Aggregate ALL landed cost components consistently
  const pCost = Number(vehicle.purchaseCost || vehicle.purchase_price || vehicle.purchase_cost || 0);
  const rCost = Number(vehicle.repairCost || 0);
  const chCost = Number(vehicle.challanCost || 0);
  const docCost = Number(vehicle.documentationCost || 0);
  const transCost = Number(vehicle.transportationCost || 0);
  const labCost = Number(vehicle.labourCost || 0);
  const othCost = Number(vehicle.otherCost || 0);
  const rtoCost = Number(vehicle.rtoCost || vehicle.rto_cost || 0);

  vehicle.totalCost = pCost + rCost + chCost + docCost + transCost + labCost + othCost + rtoCost;
  vehicle.total_cost = vehicle.totalCost;

  // Preserve dealer selling price and update expected profit
  const currentSellingPrice = Number(vehicle.sellingPrice || vehicle.price || vehicle.selling_price || 0);
  if (currentSellingPrice > 0) {
    vehicle.expected_profit = currentSellingPrice - vehicle.totalCost;
    vehicle.profit = vehicle.expected_profit;
  }

  // Automatic Lifecycle Stage Transition based on Active Pre-Delivery Workshop Jobs
  const anyOpenRepairs = activeRepairs.some(r => r.repairStatus === 'In Progress' || r.repairStatus === 'Open');
  if (!anyOpenRepairs && activeRepairs.length > 0 && !isSoldOrCustomerOwned) {
    vehicle.status = 'Available';
    vehicle.lifecycle_stage = 'READY_FOR_SALE';
  } else if (anyOpenRepairs && !isSoldOrCustomerOwned) {
    vehicle.status = 'Under Repair';
    vehicle.lifecycle_stage = 'UNDER_REPAIR';
  }

  await vehicle.save({ session });
  return vehicle;
};

// 5. Auto-Deduct Inventory Parts for Repair Job
exports.deductPartsForRepair = async (repairDoc, session = null) => {
  if (repairDoc.stockDeducted) {
    return { success: true, message: 'Stock already deducted previously' };
  }

  if (!Array.isArray(repairDoc.sparePartsUsed) || repairDoc.sparePartsUsed.length === 0) {
    // Reconcile vehicle cost in case of zero-parts job
    if (!repairDoc.isWarrantyClaim && repairDoc.repairType !== 'Warranty Claim (After-Sale Complaint)') {
      await exports.reconcileVehicleRepairCost(repairDoc.registrationNumber, repairDoc.vehicleId, session);
    }
    return { success: true, message: 'No parts to deduct' };
  }

  // 1. Pre-validation: Ensure sufficient stock for all parts before mutating
  for (const item of repairDoc.sparePartsUsed) {
    const part = await Part.findOne({
      $or: [
        { partId: item.partId },
        { sku: item.sku || item.partId },
        { partNo: item.sku || item.partId }
      ]
    }).session(session);

    if (!part) {
      throw new Error(`Spare part "${item.partName}" (${item.partId}) not found in inventory!`);
    }

    const currentQty = Number(part.quantity !== undefined ? part.quantity : (part.stock || 0));
    if (currentQty < Number(item.quantity)) {
      throw new Error(`Insufficient stock for "${part.partName}". Available: ${currentQty}, Required: ${item.quantity}`);
    }
  }

  // 2. Execution: Deduct stock and record audit movements
  for (const item of repairDoc.sparePartsUsed) {
    const part = await Part.findOne({
      $or: [
        { partId: item.partId },
        { sku: item.sku || item.partId },
        { partNo: item.sku || item.partId }
      ]
    }).session(session);

    const currentQty = Number(part.quantity !== undefined ? part.quantity : (part.stock || 0));
    const deductQty = Number(item.quantity);
    const newQty = currentQty - deductQty;

    part.quantity = newQty;
    part.stock = newQty;
    part.currentStock = newQty;

    part.stockMovements = part.stockMovements || [];
    part.stockMovements.unshift({
      type: 'OUT',
      quantity: deductQty,
      reason: `Fitted in Repair #${repairDoc.repairId}`,
      vehicleId: repairDoc.vehicleId || '',
      vehicleRegNo: repairDoc.registrationNumber || '',
      date: new Date(),
      loggedBy: 'Workshop Service Bay'
    });

    part.vehicleUsage = part.vehicleUsage || [];
    part.vehicleUsage.unshift({
      vehicleId: repairDoc.vehicleId || '',
      vehicleRegNo: repairDoc.registrationNumber || '',
      quantity: deductQty,
      usedAt: new Date(),
      jobCardNo: repairDoc.repairId
    });

    await part.save({ session });
  }

  repairDoc.stockDeducted = true;
  repairDoc.stockRestored = false;
  await repairDoc.save({ session });

  // 3. Sync to Vehicle inventory record strictly if Pre-Delivery Refurbishment
  const isPreDelivery = (
    repairDoc.workflowType === 'PRE_DELIVERY_REFURBISHMENT' ||
    (!repairDoc.workflowType && repairDoc.repairType === 'Pre-Delivery Refurbishment')
  );
  if (isPreDelivery && !repairDoc.isWarrantyClaim && repairDoc.repairType !== 'Warranty Claim (After-Sale Complaint)') {
    await exports.reconcileVehicleRepairCost(repairDoc.registrationNumber, repairDoc.vehicleId, session);
  }

  return { success: true };
};

// 6. Restore Inventory Parts when a Job Card is Cancelled (Durable & Idempotent per-part tracking)
exports.restorePartsForRepair = async (repairDoc, user = null, session = null, opId = null) => {
  if (!repairDoc.stockDeducted) {
    return { success: true, message: 'Stock was never deducted for this repair' };
  }

  const effectiveOpId = opId || repairDoc.cancellationOpId || `RESTORE-${repairDoc.repairId}`;
  repairDoc.cancellationOpId = effectiveOpId;

  const isPreDelivery = (
    repairDoc.workflowType === 'PRE_DELIVERY_REFURBISHMENT' ||
    (!repairDoc.workflowType && repairDoc.repairType === 'Pre-Delivery Refurbishment')
  );

  if (repairDoc.stockRestored) {
    // If stock was already restored, but vehicle cost reconciliation was interrupted, complete reconciliation!
    if (isPreDelivery && !repairDoc.costReconciled && !repairDoc.isWarrantyClaim && repairDoc.repairType !== 'Warranty Claim (After-Sale Complaint)') {
      await exports.reconcileVehicleRepairCost(repairDoc.registrationNumber, repairDoc.vehicleId, session);
      repairDoc.costReconciled = true;
      repairDoc.costReconciledAt = new Date();
      await repairDoc.save({ session });
    }
    return { success: true, message: 'Stock already restored previously' };
  }

  if (Array.isArray(repairDoc.sparePartsUsed) && repairDoc.sparePartsUsed.length > 0) {
    for (const item of repairDoc.sparePartsUsed) {
      // Fix A: Durable per-part restoration tracking
      if (item.restored === true) {
        continue; // Part already restored in previous attempt
      }

      const totalItemQty = Number(item.quantity || 0);
      const alreadyRestored = Number(item.restoredQty || 0);
      const toRestore = totalItemQty - alreadyRestored;

      if (toRestore <= 0) {
        item.restored = true;
        item.restoredQty = totalItemQty;
        item.restoredAt = item.restoredAt || new Date();
        continue;
      }

      const itemOpId = `${effectiveOpId}-${item.partId}`;

      const existingPart = await Part.findOne({
        $or: [
          { partId: item.partId },
          { sku: item.sku || item.partId },
          { partNo: item.sku || item.partId }
        ]
      }).session(session);

      if (existingPart) {
        // Check if movement with this itemOpId already exists on this part
        const alreadyApplied = Array.isArray(existingPart.stockMovements) &&
          existingPart.stockMovements.some(m => m.opId === itemOpId);

        if (!alreadyApplied) {
          const movement = {
            type: 'IN',
            quantity: toRestore,
            reason: `Cancelled Workshop Job Card #${repairDoc.repairId} (Op: ${effectiveOpId})`,
            opId: itemOpId,
            vehicleId: repairDoc.vehicleId || '',
            vehicleRegNo: repairDoc.registrationNumber || '',
            date: new Date(),
            loggedBy: user?.name || 'Workshop Service Bay'
          };

          // Atomic conditional update: only increment if itemOpId is not in stockMovements
          await Part.findOneAndUpdate(
            {
              _id: existingPart._id,
              'stockMovements.opId': { $ne: itemOpId }
            },
            {
              $inc: {
                quantity: toRestore,
                stock: toRestore,
                currentStock: toRestore
              },
              $push: {
                stockMovements: {
                  $each: [movement],
                  $position: 0
                }
              }
            },
            { returnDocument: 'after', session }
          );
        }

        // Commit per-part restoration flag immediately to prevent duplicate restoration on crash
        item.restored = true;
        item.restoredQty = totalItemQty;
        item.restoredAt = new Date();
        await repairDoc.save({ session });
      } else {
        item.restored = true;
        item.restoredQty = totalItemQty;
        item.restoredAt = new Date();
        await repairDoc.save({ session });
      }
    }
  }

  repairDoc.stockRestored = true;
  await repairDoc.save({ session });

  // Reconcile vehicle cost strictly if Pre-Delivery Refurbishment (Fix B)
  if (isPreDelivery && !repairDoc.isWarrantyClaim && repairDoc.repairType !== 'Warranty Claim (After-Sale Complaint)') {
    await exports.reconcileVehicleRepairCost(repairDoc.registrationNumber, repairDoc.vehicleId, session);
    repairDoc.costReconciled = true;
    repairDoc.costReconciledAt = new Date();
    await repairDoc.save({ session });
  }

  return { success: true };
};

// 7. Differential Spare Parts Adjustment on Job Card Edit (Fix D: Crash Recovery & Journaling)
exports.adjustPartsForRepair = async (repairDoc, newSparePartsArray, user = null, session = null, editOpId = null) => {
  // Reject edits on cancelled Job Cards
  if (repairDoc.repairStatus === 'Cancelled' || repairDoc.status === 'Cancelled') {
    throw new Error('Cannot modify spare parts for a Cancelled Workshop Job Card');
  }

  // Stable Operation ID for idempotency & crash recovery
  const opId = editOpId || `EDIT-${repairDoc.repairId}-${Date.now()}`;
  if (repairDoc.lastAppliedEditOpId && repairDoc.lastAppliedEditOpId === opId) {
    return { success: true, message: 'Edit operation already applied' };
  }

  // Check if recovering from a crash where parts were already mutated for this exact opId
  const isRecoveringCrash = (repairDoc.pendingEdit?.opId === opId && repairDoc.pendingEdit?.status === 'MUTATED_PARTS');

  // Consolidate duplicate items in newSparePartsArray
  const consolidatedMap = new Map();
  if (Array.isArray(newSparePartsArray)) {
    for (const p of newSparePartsArray) {
      const pId = p.partId || p.sku || p.partNo;
      if (!pId) continue;
      const qty = Math.max(0, Number(p.quantity || 0));
      if (qty <= 0) continue;
      if (consolidatedMap.has(pId)) {
        const existing = consolidatedMap.get(pId);
        existing.quantity += qty;
        existing.totalCost += Number(p.totalCost || (qty * (p.unitCost || existing.unitCost || 0)));
      } else {
        consolidatedMap.set(pId, {
          partId: p.partId || pId,
          sku: p.sku || '',
          partName: p.partName || '',
          quantity: qty,
          unitCost: Number(p.unitCost || 0),
          sellingPrice: Number(p.sellingPrice || 0),
          totalCost: Number(p.totalCost || (qty * (p.unitCost || 0))),
          restored: false,
          restoredQty: 0
        });
      }
    }
  }

  const consolidatedParts = Array.from(consolidatedMap.values());

  if (!isRecoveringCrash) {
    // Build map of previously committed parts
    const oldMap = new Map();
    for (const p of (repairDoc.sparePartsUsed || [])) {
      const pId = p.partId || p.sku || p.partNo;
      if (!pId) continue;
      const qty = Number(p.quantity || 0);
      if (oldMap.has(pId)) {
        oldMap.set(pId, oldMap.get(pId) + qty);
      } else {
        oldMap.set(pId, qty);
      }
    }

    // Calculate differential for every part involved
    const allPartIds = new Set([...oldMap.keys(), ...consolidatedMap.keys()]);
    const diffs = [];
    for (const pId of allPartIds) {
      const oldQty = oldMap.get(pId) || 0;
      const newQty = consolidatedMap.has(pId) ? consolidatedMap.get(pId).quantity : 0;
      const delta = newQty - oldQty; // >0: deduct extra; <0: restore excess
      diffs.push({ pId, oldQty, newQty, delta });
    }

    // 1. Validation Phase: check stock for all positive deltas before applying any mutation
    const partDocsMap = new Map();
    for (const d of diffs) {
      const part = await Part.findOne({
        $or: [{ partId: d.pId }, { sku: d.pId }, { partNo: d.pId }]
      }).session(session);

      if (!part && d.newQty > 0) {
        throw new Error(`Spare part "${d.pId}" not found in inventory!`);
      }

      if (part) {
        partDocsMap.set(d.pId, part);
        const currentStock = Number(part.quantity !== undefined ? part.quantity : (part.stock || 0));
        if (d.delta > 0 && currentStock < d.delta) {
          throw new Error(`Insufficient stock for "${part.partName}". Available: ${currentStock}, Required additional: ${d.delta}`);
        }
      }
    }

    // Journal the pending operation before mutating inventory
    repairDoc.pendingEdit = {
      opId,
      requestedAt: new Date(),
      status: 'MUTATING_PARTS',
      diffs: diffs.map(d => ({ pId: d.pId, delta: d.delta }))
    };
    await repairDoc.save({ session });

    // 2. Mutation Phase: apply stock adjustments
    for (const d of diffs) {
      if (d.delta === 0) continue;
      const part = partDocsMap.get(d.pId);
      if (!part) continue;

      const currentStock = Number(part.quantity !== undefined ? part.quantity : (part.stock || 0));
      const newStock = currentStock - d.delta;

      part.quantity = newStock;
      part.stock = newStock;
      part.currentStock = newStock;

      part.stockMovements = part.stockMovements || [];
      if (d.delta > 0) {
        part.stockMovements.unshift({
          type: 'OUT',
          quantity: d.delta,
          reason: `Additional parts fitted in Repair #${repairDoc.repairId} (Op: ${opId})`,
          opId: `${opId}-${d.pId}`,
          vehicleId: repairDoc.vehicleId || '',
          vehicleRegNo: repairDoc.registrationNumber || '',
          date: new Date(),
          loggedBy: user?.name || 'Workshop Service Bay'
        });
      } else if (d.delta < 0) {
        part.stockMovements.unshift({
          type: 'IN',
          quantity: -d.delta,
          reason: `Removed/Reduced in Repair #${repairDoc.repairId} (Op: ${opId})`,
          opId: `${opId}-${d.pId}`,
          vehicleId: repairDoc.vehicleId || '',
          vehicleRegNo: repairDoc.registrationNumber || '',
          date: new Date(),
          loggedBy: user?.name || 'Workshop Service Bay'
        });
      }

      await part.save({ session });
    }

    // Mark parts mutated in journal
    repairDoc.pendingEdit.status = 'MUTATED_PARTS';
    await repairDoc.save({ session });
  }

  // 3. Finalize repair document
  repairDoc.sparePartsUsed = consolidatedParts;
  repairDoc.partsCost = repairDoc.sparePartsUsed.reduce((sum, p) => {
    return sum + Number(p.totalCost || (p.quantity * (p.unitCost || 0)));
  }, 0);
  repairDoc.totalRepairCost = Number(repairDoc.partsCost || 0) +
    Number(repairDoc.labourCharges || 0) +
    Number(repairDoc.otherRepairExpenses || 0);
  repairDoc.stockDeducted = repairDoc.sparePartsUsed.length > 0;
  if (repairDoc.sparePartsUsed.length === 0) {
    repairDoc.stockRestored = false;
  }
  repairDoc.lastAppliedEditOpId = opId;
  repairDoc.pendingEdit = { opId, status: 'COMMITTED', committedAt: new Date() };

  await repairDoc.save({ session });

  // 4. Reconcile vehicle cost strictly if Pre-Delivery Refurbishment
  const isPreDelivery = (
    repairDoc.workflowType === 'PRE_DELIVERY_REFURBISHMENT' ||
    (!repairDoc.workflowType && repairDoc.repairType === 'Pre-Delivery Refurbishment')
  );
  if (isPreDelivery && !repairDoc.isWarrantyClaim && repairDoc.repairType !== 'Warranty Claim (After-Sale Complaint)') {
    await exports.reconcileVehicleRepairCost(repairDoc.registrationNumber, repairDoc.vehicleId, session);
  }

  return { success: true };
};

// 8. Reverse Warranty Claim upon Job Card Cancellation (Fix C: Idempotent Warranty Reversal)
exports.reverseWarrantyClaim = async (repairDoc, session = null) => {
  let sale = null;
  // Match strictly by saleId or repairId in warrantyClaims. Never use registrationNumber alone!
  if (repairDoc.warrantyClaimDetails?.saleId) {
    sale = await VehicleSale.findOne({ saleId: repairDoc.warrantyClaimDetails.saleId }).session(session);
  }
  if (!sale) {
    sale = await VehicleSale.findOne({
      $or: [
        { 'warrantyClaims.repairId': repairDoc.repairId },
        { 'warrantyClaims.repairJobId': repairDoc.repairId }
      ]
    }).session(session);
  }

  if (sale && Array.isArray(sale.warrantyClaims)) {
    let modified = false;
    sale.warrantyClaims.forEach(claim => {
      if (claim.repairId === repairDoc.repairId || claim.repairJobId === repairDoc.repairId || (claim.claimId && claim.claimId === `CLM-${repairDoc.repairId}`)) {
        if (claim.status !== 'Cancelled') {
          claim.status = 'Cancelled';
          modified = true;
        }
      }
    });

    if (modified) {
      const activeClaims = sale.warrantyClaims.filter(c => c.status !== 'Cancelled');
      sale.warrantyClaimsCost = activeClaims.reduce((sum, c) => sum + Number(c.totalClaimCost || c.costBorne || 0), 0);
      const baseProfit = Number(sale.netProfit !== undefined ? sale.netProfit : (sale.profit || 0));
      sale.adjustedNetProfit = baseProfit - sale.warrantyClaimsCost;

      await sale.save({ session });
      await exports.applyWarrantyToSoldVehicle(sale, session);
    }
  }

  repairDoc.warrantyReversed = true;
  repairDoc.warrantyReversedAt = new Date();
  await repairDoc.save({ session });

  return sale;
};

// 9. Sync Spare Parts Inward Procurement to Central Cashbook (Fix VER-3C-P1-06)
exports.syncSparePartsProcurementPayment = async (part, movement, reqBody = {}, user = null, session = null) => {
  if (!movement || movement.type !== 'IN') return null;

  const reason = (movement.reason || reqBody.reason || '').toLowerCase();
  // Do not create a procurement expense for adjustments, opening stock, audits, or returns
  const isNonPurchase = reason.includes('opening') ||
    reason.includes('adjustment') ||
    reason.includes('audit') ||
    reason.includes('correction') ||
    reason.includes('restore') ||
    reason.includes('return');
  if (isNonPurchase) return null;

  const qty = Number(movement.quantity || reqBody.quantity || 0);
  if (qty <= 0) return null;

  // Calculate procurement amount using dealer acquisition cost (purchasePrice || unitCost), NEVER sellingPrice
  const unitDealerCost = Number(part.purchasePrice || part.unitCost || 0);
  const totalDisbursement = Math.round(qty * unitDealerCost);
  if (totalDisbursement <= 0) return null;

  const opId = movement.opId || reqBody.operationId || reqBody.opId || reqBody.referenceId || reqBody.invoiceNo || reqBody.billNo;

  // Idempotency check: prevent duplicate payments on retries or repeated requests
  let existingPayment = null;
  if (opId) {
    existingPayment = await Payment.findOne({
      category: 'SPARE_PARTS',
      direction: 'OUT',
      $or: [
        { referenceId: opId },
        { transactionRef: opId },
        { referenceId: `${part.partId}-${opId}` }
      ]
    }).session(session);
  }

  if (existingPayment) {
    return existingPayment;
  }

  const safeRand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const paymentId = `MDA-OUT-${Date.now().toString(36).toUpperCase()}-${safeRand}`;
  const supplierName = (movement.supplier || reqBody.supplier || part.supplier || 'Local Spare Parts Distributor').trim();

  const paymentData = {
    paymentId,
    receiptNo: paymentId,
    direction: 'OUT',
    paymentType: 'Payment Out',
    category: 'SPARE_PARTS',
    amount: totalDisbursement,
    paymentMode: reqBody.paymentMode || 'Cash',
    partyId: part.supplierId || '',
    partyName: supplierName,
    partyType: 'Vendor',
    vehicleId: movement.vehicleId || reqBody.vehicleId || '',
    vehicleRegNo: (movement.vehicleRegNo || reqBody.vehicleRegNo || '').toUpperCase(),
    referenceId: opId || `PROC-${part.partId}-${Date.now()}`,
    transactionRef: reqBody.invoiceNo || reqBody.billNo || reqBody.transactionRef || (opId || ''),
    paymentDate: reqBody.paymentDate ? new Date(reqBody.paymentDate) : (movement.date ? new Date(movement.date) : new Date()),
    status: 'Cleared',
    notes: reqBody.notes || `Spare parts inward procurement: ${qty}x ${part.partName} @ ₹${unitDealerCost}`,
    recordedBy: user?.name || reqBody.loggedBy || 'Admin'
  };

  const [payment] = await Payment.create([paymentData], { session });
  return payment;
};

// 10. Sync Retail Workshop Repair to Central Cashbook & Customer Ledger (Fix VER-3C-P1-05 & VER-3C-P2-06)
exports.syncRepairFinancials = async (repairDoc, reqBody = {}, user = null, session = null) => {
  if (!repairDoc) return null;

  // Only retail customer repairs generate cash receipts and customer ledger entries.
  // Pre-Delivery Refurbishment (fleet work), Free Warranty claims, and Goodwill repairs are dealership-absorbed.
  const isRetailCustomerRepair = Boolean(
    (repairDoc.workflowType === 'CUSTOMER_WORKSHOP' || (!repairDoc.workflowType && repairDoc.repairType !== 'Pre-Delivery Refurbishment')) &&
    !repairDoc.isWarrantyClaim &&
    repairDoc.repairType !== 'Warranty Claim (After-Sale Complaint)' &&
    repairDoc.workflowType !== 'WARRANTY_CLAIM' &&
    repairDoc.workflowType !== 'PRE_DELIVERY_REFURBISHMENT' &&
    !repairDoc.isGoodwill &&
    repairDoc.paymentStatus !== 'Goodwill Free Repair'
  );

  if (!isRetailCustomerRepair) {
    // If repair was changed to fleet or warranty work, clean up any stale payment
    await Payment.deleteMany({
      referenceId: repairDoc.repairId,
      category: 'REPAIR_BILL'
    }).session(session);
    return null;
  }

  const totalBill = Math.round(Number(repairDoc.totalRepairCost || 0));

  // Determine received payment amount
  let receivedAmount = 0;
  if (repairDoc.paymentStatus === 'Paid') {
    receivedAmount = Math.round(Number(
      reqBody.amountPaid !== undefined ? reqBody.amountPaid :
        (reqBody.paidAmount !== undefined ? reqBody.paidAmount :
          (repairDoc.amountPaid !== undefined && repairDoc.amountPaid > 0 ? repairDoc.amountPaid : totalBill))
    ));
    if (receivedAmount <= 0) receivedAmount = totalBill;
  } else if (repairDoc.paymentStatus === 'Partial') {
    receivedAmount = Math.round(Number(
      reqBody.amountPaid !== undefined ? reqBody.amountPaid :
        (reqBody.paidAmount !== undefined ? reqBody.paidAmount :
          (reqBody.receivedAmount !== undefined ? reqBody.receivedAmount : (repairDoc.amountPaid || 0)))
    ));
  } else {
    // Unpaid, Billed to Fleet, Free Under Warranty
    receivedAmount = 0;
  }

  // Update repairDoc fields
  repairDoc.amountPaid = receivedAmount;
  if (reqBody.paymentMode) repairDoc.paymentMode = reqBody.paymentMode;

  // --------------------------------------------------------------------------
  // A. Centralized Cashbook Receipt Synchronization (VER-3C-P1-05)
  // --------------------------------------------------------------------------
  let existingPayment = await Payment.findOne({
    referenceId: repairDoc.repairId,
    category: 'REPAIR_BILL',
    direction: 'IN'
  }).session(session);

  if (receivedAmount > 0) {
    const payMode = reqBody.paymentMode || repairDoc.paymentMode || 'Cash';
    const custName = (repairDoc.customerName || 'Retail Workshop Customer').trim();

    if (existingPayment) {
      existingPayment.amount = receivedAmount;
      existingPayment.paymentMode = payMode;
      existingPayment.partyName = custName;
      existingPayment.vehicleRegNo = (repairDoc.registrationNumber || '').toUpperCase();
      existingPayment.notes = `Workshop service bill payment for Job Card #${repairDoc.repairId} (${repairDoc.repairDescription})`;
      await existingPayment.save({ session });
    } else {
      const safeRand = crypto.randomBytes(3).toString('hex').toUpperCase();
      const paymentId = `MDA-REC-${Date.now().toString(36).toUpperCase()}-${safeRand}`;
      const [newPayment] = await Payment.create([{
        paymentId,
        receiptNo: `REC-${repairDoc.repairId}`,
        direction: 'IN',
        paymentType: 'Payment In',
        category: 'REPAIR_BILL',
        amount: receivedAmount,
        paymentMode: payMode,
        partyId: repairDoc.customerId || '',
        partyName: custName,
        partyType: 'Customer',
        vehicleId: repairDoc.vehicleId || '',
        vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
        vehicleName: repairDoc.vehicleName || '',
        referenceId: repairDoc.repairId,
        transactionRef: reqBody.transactionRef || `JOB-${repairDoc.repairId}`,
        paymentDate: repairDoc.repairDate || new Date(),
        status: 'Cleared',
        notes: `Workshop service bill payment for Job Card #${repairDoc.repairId} (${repairDoc.repairDescription})`,
        recordedBy: user?.name || reqBody.loggedBy || 'Cashier'
      }], { session });
      existingPayment = newPayment;
    }
  } else if (existingPayment) {
    // If receivedAmount became 0 (e.g. status changed to Unpaid), remove existing Cash In voucher
    await Payment.findByIdAndDelete(existingPayment._id).session(session);
    existingPayment = null;
  }

  // --------------------------------------------------------------------------
  // B. Customer Ledger Debit & Credit Synchronization (VER-3C-P2-06)
  // --------------------------------------------------------------------------
  const hasCustomer = Boolean(
    repairDoc.customerId &&
    String(repairDoc.customerId).trim() !== '' &&
    repairDoc.customerName !== 'Showroom Stock Vehicle'
  );

  if (hasCustomer) {
    const custId = String(repairDoc.customerId).trim();
    const custName = (repairDoc.customerName || 'Customer').trim();
    const custPhone = repairDoc.customerPhone || '';
    const payMode = reqBody.paymentMode || repairDoc.paymentMode || 'Cash';

    // 1. Reconcile DEBIT (Bill Receivable)
    const existingDebit = await LedgerEntry.findOne({
      customerId: custId,
      referenceNo: repairDoc.repairId,
      transactionType: 'DEBIT',
      category: 'REPAIR_BILL'
    }).session(session);

    if (totalBill > 0) {
      if (!existingDebit) {
        await exports.recordLedgerTransaction({
          customerId: custId,
          customerName: custName,
          customerPhone: custPhone,
          transactionType: 'DEBIT',
          category: 'REPAIR_BILL',
          amount: totalBill,
          referenceNo: repairDoc.repairId,
          vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
          vehicleId: repairDoc.vehicleId || '',
          paymentMode: payMode,
          notes: `Workshop service charges: Job Card #${repairDoc.repairId} (${repairDoc.repairDescription})`,
          loggedBy: user?.name || 'ServiceAdvisor'
        });
      } else if (existingDebit.debitAmount !== totalBill) {
        // Reconcile bill amount change via differential ledger posting
        const billDiff = totalBill - existingDebit.debitAmount;
        if (billDiff > 0) {
          await exports.recordLedgerTransaction({
            customerId: custId,
            customerName: custName,
            customerPhone: custPhone,
            transactionType: 'DEBIT',
            category: 'REPAIR_BILL',
            amount: billDiff,
            referenceNo: `${repairDoc.repairId}-ADJ-${Date.now()}`,
            vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
            vehicleId: repairDoc.vehicleId || '',
            paymentMode: payMode,
            notes: `Bill adjustment (+₹${billDiff}) for Job Card #${repairDoc.repairId}`,
            loggedBy: user?.name || 'ServiceAdvisor'
          });
        } else if (billDiff < 0) {
          await exports.recordLedgerTransaction({
            customerId: custId,
            customerName: custName,
            customerPhone: custPhone,
            transactionType: 'CREDIT',
            category: 'REPAIR_BILL',
            amount: Math.abs(billDiff),
            referenceNo: `${repairDoc.repairId}-ADJ-${Date.now()}`,
            vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
            vehicleId: repairDoc.vehicleId || '',
            paymentMode: payMode,
            notes: `Bill reduction (-₹${Math.abs(billDiff)}) for Job Card #${repairDoc.repairId}`,
            loggedBy: user?.name || 'ServiceAdvisor'
          });
        }
        existingDebit.debitAmount = totalBill;
        await existingDebit.save({ session });
      }
    }

    // 2. Reconcile CREDIT (Payment Received)
    const creditRef = `PAY-${repairDoc.repairId}`;
    const existingCredit = await LedgerEntry.findOne({
      customerId: custId,
      referenceNo: creditRef,
      transactionType: 'CREDIT',
      category: 'REPAIR_BILL'
    }).session(session);

    if (receivedAmount > 0) {
      if (!existingCredit) {
        await exports.recordLedgerTransaction({
          customerId: custId,
          customerName: custName,
          customerPhone: custPhone,
          transactionType: 'CREDIT',
          category: 'REPAIR_BILL',
          amount: receivedAmount,
          referenceNo: creditRef,
          vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
          vehicleId: repairDoc.vehicleId || '',
          paymentMode: payMode,
          notes: `Payment received for Job Card #${repairDoc.repairId}`,
          loggedBy: user?.name || 'Cashier'
        });
      } else if (existingCredit.creditAmount !== receivedAmount) {
        const creditDiff = receivedAmount - existingCredit.creditAmount;
        if (creditDiff > 0) {
          await exports.recordLedgerTransaction({
            customerId: custId,
            customerName: custName,
            customerPhone: custPhone,
            transactionType: 'CREDIT',
            category: 'REPAIR_BILL',
            amount: creditDiff,
            referenceNo: `${creditRef}-ADJ-${Date.now()}`,
            vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
            vehicleId: repairDoc.vehicleId || '',
            paymentMode: payMode,
            notes: `Additional payment (+₹${creditDiff}) for Job Card #${repairDoc.repairId}`,
            loggedBy: user?.name || 'Cashier'
          });
        } else if (creditDiff < 0) {
          await exports.recordLedgerTransaction({
            customerId: custId,
            customerName: custName,
            customerPhone: custPhone,
            transactionType: 'DEBIT',
            category: 'REPAIR_BILL',
            amount: Math.abs(creditDiff),
            referenceNo: `${creditRef}-ADJ-${Date.now()}`,
            vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
            vehicleId: repairDoc.vehicleId || '',
            paymentMode: payMode,
            notes: `Payment reduction (-₹${Math.abs(creditDiff)}) for Job Card #${repairDoc.repairId}`,
            loggedBy: user?.name || 'Cashier'
          });
        }
        existingCredit.creditAmount = receivedAmount;
        await existingCredit.save({ session });
      }
    } else if (existingCredit && receivedAmount === 0) {
      // Payment was revoked: debit back to restore customer debt
      await exports.recordLedgerTransaction({
        customerId: custId,
        customerName: custName,
        customerPhone: custPhone,
        transactionType: 'DEBIT',
        category: 'REPAIR_BILL',
        amount: existingCredit.creditAmount,
        referenceNo: `${creditRef}-REV-${Date.now()}`,
        vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
        vehicleId: repairDoc.vehicleId || '',
        paymentMode: payMode,
        notes: `Payment revoked/reverted for Job Card #${repairDoc.repairId}`,
        loggedBy: user?.name || 'Cashier'
      });
      existingCredit.creditAmount = 0;
      await existingCredit.save({ session });
    }
  }

  repairDoc.financialSynced = true;
  repairDoc.financialSyncedAt = new Date();
  await repairDoc.save({ session });

  return { payment: existingPayment };
};

// 11. Reverse Repair Financials upon Job Card Cancellation / Safe Deletion
exports.reverseRepairFinancials = async (repairDoc, user = null, session = null) => {
  if (!repairDoc) return null;

  // 1. Reconcile Cashbook Receipts: remove or void Cash In vouchers for this repair
  await Payment.deleteMany({
    referenceId: repairDoc.repairId,
    category: 'REPAIR_BILL',
    direction: 'IN'
  }).session(session);

  // 2. Reconcile Customer Ledger: reverse outstanding customer balance for this repair
  if (repairDoc.customerId && String(repairDoc.customerId).trim() !== '') {
    const custId = String(repairDoc.customerId).trim();
    const custName = (repairDoc.customerName || 'Customer').trim();
    const custPhone = repairDoc.customerPhone || '';

    // Calculate net ledger balance from this Job Card
    const entries = await LedgerEntry.find({
      customerId: custId,
      $or: [
        { referenceNo: repairDoc.repairId },
        { referenceNo: new RegExp(`^${repairDoc.repairId}`) },
        { referenceNo: `PAY-${repairDoc.repairId}` },
        { referenceNo: new RegExp(`^PAY-${repairDoc.repairId}`) }
      ]
    }).session(session);

    let netDebit = 0;
    let netCredit = 0;
    entries.forEach(e => {
      netDebit += Number(e.debitAmount || 0);
      netCredit += Number(e.creditAmount || 0);
    });

    const netOwed = netDebit - netCredit;

    // Check if cancellation reversal was already posted (idempotency guard)
    const alreadyReversed = await LedgerEntry.findOne({
      customerId: custId,
      referenceNo: `CANCEL-${repairDoc.repairId}`,
      category: 'REPAIR_BILL'
    }).session(session);

    if (!alreadyReversed && netOwed > 0) {
      // Customer owed an unpaid balance on this cancelled bill: credit customer account to void the receivable
      await exports.recordLedgerTransaction({
        customerId: custId,
        customerName: custName,
        customerPhone: custPhone,
        transactionType: 'CREDIT',
        category: 'REPAIR_BILL',
        amount: netOwed,
        referenceNo: `CANCEL-${repairDoc.repairId}`,
        vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
        vehicleId: repairDoc.vehicleId || '',
        paymentMode: repairDoc.paymentMode || 'Cash',
        notes: `Cancellation / Void of Job Card #${repairDoc.repairId}`,
        loggedBy: user?.name || 'Manager'
      });
    } else if (!alreadyReversed && netOwed < 0) {
      // Net credit existed: post debit to settle
      await exports.recordLedgerTransaction({
        customerId: custId,
        customerName: custName,
        customerPhone: custPhone,
        transactionType: 'DEBIT',
        category: 'REPAIR_BILL',
        amount: Math.abs(netOwed),
        referenceNo: `CANCEL-${repairDoc.repairId}`,
        vehicleRegNo: (repairDoc.registrationNumber || '').toUpperCase(),
        vehicleId: repairDoc.vehicleId || '',
        paymentMode: repairDoc.paymentMode || 'Cash',
        notes: `Cancellation settlement of Job Card #${repairDoc.repairId}`,
        loggedBy: user?.name || 'Manager'
      });
    }
  }

  repairDoc.amountPaid = 0;
  return { reversed: true };
};
