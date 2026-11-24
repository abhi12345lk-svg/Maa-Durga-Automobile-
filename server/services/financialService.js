const mongoose = require('mongoose');
const Part = require('../models/Part');
const Vehicle = require('../models/Vehicle');
const Payment = require('../models/Payment');
const LedgerEntry = require('../models/LedgerEntry');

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
  } catch {}

  return {
    receiptNo,
    paymentRecord,
    account: accountDoc
  };
};

// 4. Auto-Deduct Inventory Parts for Repair Job
exports.deductPartsForRepair = async (repairDoc) => {
  if (repairDoc.stockDeducted) {
    return { success: true, message: 'Stock already deducted previously' };
  }

  if (!Array.isArray(repairDoc.sparePartsUsed) || repairDoc.sparePartsUsed.length === 0) {
    return { success: true, message: 'No parts to deduct' };
  }

  // 1. Pre-validation: Ensure sufficient stock for all parts
  for (const item of repairDoc.sparePartsUsed) {
    const part = await Part.findOne({
      $or: [
        { partId: item.partId },
        { sku: item.sku || item.partId },
        { partNo: item.sku || item.partId }
      ]
    });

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
    });

    const currentQty = Number(part.quantity !== undefined ? part.quantity : (part.stock || 0));
    const deductQty = Number(item.quantity);
    const newQty = currentQty - deductQty;

    part.quantity = newQty;
    part.stock = newQty;
    part.currentStock = newQty;

    part.stockMovements.unshift({
      type: 'OUT',
      quantity: deductQty,
      reason: `Fitted in Repair #${repairDoc.repairId}`,
      vehicleId: repairDoc.vehicleId || '',
      vehicleRegNo: repairDoc.registrationNumber || '',
      date: new Date(),
      loggedBy: 'Workshop Service Bay'
    });

    part.vehicleUsage.unshift({
      vehicleId: repairDoc.vehicleId || '',
      vehicleRegNo: repairDoc.registrationNumber || '',
      quantity: deductQty,
      usedAt: new Date(),
      jobCardNo: repairDoc.repairId
    });

    await part.save();
  }

  repairDoc.stockDeducted = true;
  await repairDoc.save();

  // 3. Sync to Vehicle inventory record if vehicle exists
  if (repairDoc.registrationNumber) {
    const vehicle = await Vehicle.findOne({ registrationNumber: repairDoc.registrationNumber.toUpperCase() });
    if (vehicle) {
      vehicle.repairCost = (vehicle.repairCost || 0) + Number(repairDoc.totalRepairCost || 0);
      vehicle.totalCost = (vehicle.purchaseCost || 0) + vehicle.repairCost;
      if (repairDoc.repairStatus === 'Completed' || repairDoc.repairStatus === 'Delivered') {
        vehicle.status = 'Available';
        vehicle.lifecycle_stage = 'READY_FOR_SALE';
      }
      await vehicle.save();
    }
  }

  return { success: true };
};
