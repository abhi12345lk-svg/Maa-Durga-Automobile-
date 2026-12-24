const LedgerEntry = require('../models/LedgerEntry');
const Customer = require('../models/Customer');
const VehicleSale = require('../models/VehicleSale');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const VehicleRepair = require('../models/VehicleRepair');
const financialService = require('../services/financialService');
const { logActivity } = require('../services/activityLogger');

const normalizeReg = (reg) => (reg || '').toUpperCase().trim();
const normalizeName = (name) => (name || '').trim().toLowerCase();

const parseStartDate = (str) => {
  if (!str) return null;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
};

const parseEndDate = (str) => {
  if (!str) return null;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(23, 59, 59, 999);
  return d;
};

// Recompute chronological running balance per customer across all their entries
const recomputeAllRunningBalances = async (targetCustomerId = null) => {
  const query = targetCustomerId ? { customerId: targetCustomerId } : {};
  const entries = await LedgerEntry.find(query).sort({ date: 1, createdAt: 1, _id: 1 });
  const balMap = new Map();
  const bulkOps = [];

  for (const e of entries) {
    const cid = e.customerId || e.customerName || 'UNKNOWN';
    const prev = balMap.get(cid) || 0;
    const next = prev + Number(e.debitAmount || 0) - Number(e.creditAmount || 0);
    balMap.set(cid, next);
    if (Number(e.runningBalance) !== next) {
      bulkOps.push({
        updateOne: {
          filter: { _id: e._id },
          update: { $set: { runningBalance: next } }
        }
      });
    }
  }

  if (bulkOps.length > 0) {
    await LedgerEntry.bulkWrite(bulkOps);
  }
};

// Build idempotent A-to-Z Customer Ledger entries from all operational modules
const syncCustomerLedgers = async () => {
  const [customers, sales, finances, loans, repairs, existingEntries] = await Promise.all([
    Customer.find({}),
    VehicleSale.find({}).sort({ saleDate: 1, createdAt: 1 }),
    FinanceAccount.find({}).sort({ financeDate: 1, createdAt: 1 }),
    LoanRecord.find({}).sort({ loanDate: 1, createdAt: 1 }),
    VehicleRepair.find({}).sort({ repairDate: 1, createdAt: 1 }),
    LedgerEntry.find({})
  ]);

  // Fast lookup helper against all Customers
  const byCid = new Map();
  const byMobile = new Map();
  const byName = new Map();
  for (const c of customers) {
    if (c.customerId) byCid.set(c.customerId, c);
    if (c._id) byCid.set(String(c._id), c);
    if (c.mobile && c.mobile !== '0000000000') byMobile.set(String(c.mobile).trim(), c);
    if (c.phone && c.phone !== '0000000000') byMobile.set(String(c.phone).trim(), c);
    if (c.name) byName.set(normalizeName(c.name), c);
  }

  const resolveParty = (rawId, rawName, rawPhone) => {
    const cleanPhone = (rawPhone || '').trim();
    const matched =
      (rawId && byCid.get(String(rawId))) ||
      (cleanPhone && cleanPhone !== '0000000000' && byMobile.get(cleanPhone)) ||
      (rawName && byName.get(normalizeName(rawName)));
    if (matched) {
      return {
        customerId: matched.customerId,
        customerName: matched.name || rawName || 'Customer',
        customerPhone: (matched.mobile && matched.mobile !== '0000000000' ? matched.mobile : cleanPhone) || ''
      };
    }
    return {
      customerId: rawId || `CUST-${(cleanPhone || normalizeName(rawName || 'walkin')).replace(/[^a-zA-Z0-9]+/g, '-')}`,
      customerName: rawName || (cleanPhone ? `Workshop Customer (${cleanPhone})` : 'Walk-in Customer'),
      customerPhone: cleanPhone || ''
    };
  };

  // Track which operational refs are re-generated so old/broken duplicates get replaced cleanly
  const syncedRefs = new Set();
  const generatedDocs = [];
  let seq = 1;
  const makeLedgerId = (tag) => `LGR-SYNC-${Date.now().toString().slice(-6)}-${tag}-${seq++}`;

  // Track (custId + regNo) covered by VehicleSale or FinanceAccount so auto-created LoanRecord doesn't double-count
  const saleKeys = new Set();
  const saleBalanceByKey = new Map();
  const financeKeys = new Set();

  // 1. Vehicle Sales -> Sale Price (DEBIT) + Down Payment (CREDIT)
  for (const sale of sales) {
    const party = resolveParty(sale.customerId, sale.customerName, sale.customerPhone);
    const regNo = normalizeReg(sale.registrationNo);
    const invRef = sale.invoiceNo || sale.saleId;
    const baseDate = new Date(sale.saleDate || sale.createdAt || Date.now());
    const validBaseDate = Number.isNaN(baseDate.getTime()) ? new Date(sale.createdAt || Date.now()) : baseDate;

    syncedRefs.add(invRef);
    syncedRefs.add(`${invRef}-DP`);
    if (sale.saleId) {
      syncedRefs.add(sale.saleId);
      syncedRefs.add(`${sale.saleId}-DP`);
    }

    const sPrice = Number(sale.sellingPrice || sale.totalAmount || 0);
    const downPay = Number(sale.paidAmount ?? sale.downPayment ?? 0);
    const keyById = `${party.customerId}::${regNo}`;
    const keyByName = `${normalizeName(party.customerName)}::${regNo}`;
    if (regNo) {
      saleKeys.add(keyById);
      saleKeys.add(keyByName);
      saleBalanceByKey.set(keyById, Math.max(0, sPrice - downPay));
      saleBalanceByKey.set(keyByName, Math.max(0, sPrice - downPay));
    }

    if (sPrice > 0) {
      generatedDocs.push({
        ledgerId: makeLedgerId('SAL'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: validBaseDate,
        transactionType: 'DEBIT',
        category: 'VEHICLE_SALE',
        referenceNo: invRef,
        debitAmount: sPrice,
        creditAmount: 0,
        vehicleId: sale.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: sale.vehicleName || '',
        paymentMode: sale.paymentMode || 'Cash',
        notes: `Vehicle Purchase · ${sale.vehicleName || 'Vehicle'} (${regNo || 'N/A'}) · Invoice #${invRef}`,
        loggedBy: sale.salesAgent || 'Sales Desk',
        isAutoSynced: true
      });
    }

    if (downPay > 0) {
      const dpDate = new Date(validBaseDate.getTime() + 1000);
      generatedDocs.push({
        ledgerId: makeLedgerId('DP'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: dpDate,
        transactionType: 'CREDIT',
        category: 'DOWN_PAYMENT',
        referenceNo: `${invRef}-DP`,
        debitAmount: 0,
        creditAmount: downPay,
        vehicleId: sale.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: sale.vehicleName || '',
        paymentMode: sale.paymentMode || 'Cash',
        notes: `Down Payment Received · ${sale.vehicleName || 'Vehicle'} (${regNo || 'N/A'}) · Invoice #${invRef}`,
        loggedBy: sale.salesAgent || 'Sales Desk',
        isAutoSynced: true
      });
    }
  }

  // 2. Finance Accounts (Module 2) -> Proc Fee & Interest (or Full Plan if no Sale) + Late Fees + EMIs + Foreclosure Rebate
  for (const fin of finances) {
    const party = resolveParty(fin.customerId, fin.customer || fin.customerName, fin.customerPhone);
    const regNo = normalizeReg(fin.registrationNumber);
    const finDate = new Date(fin.financeDate || fin.createdAt || Date.now());
    const validFinDate = Number.isNaN(finDate.getTime()) ? new Date(fin.createdAt || Date.now()) : finDate;

    // Persist resolved canonical customerId onto FinanceAccount if missing
    if (fin.customerId !== party.customerId) {
      await FinanceAccount.updateOne({ _id: fin._id }, { $set: { customerId: party.customerId } }).catch(() => {});
    }

    const keyById = `${party.customerId}::${regNo}`;
    const keyByName = `${normalizeName(party.customerName)}::${regNo}`;
    if (regNo) {
      financeKeys.add(keyById);
      financeKeys.add(keyByName);
    }

    const hasMatchedSale = regNo && (saleKeys.has(keyById) || saleKeys.has(keyByName));
    const rebate = Number(fin.foreclosureRebate || 0);
    // Original totalPayable before any foreclosure rebate reduction
    const originalPlanPayable = Number(fin.totalPayable || 0) + rebate;

    syncedRefs.add(fin.financeId);
    syncedRefs.add(`${fin.financeId}-CHG`);
    syncedRefs.add(`${fin.financeId}-REBATE`);

    if (hasMatchedSale) {
      const saleBal = saleBalanceByKey.get(keyById) ?? saleBalanceByKey.get(keyByName) ?? Number(fin.baseLoanAmount || 0);
      const procPlusInterest = Number(fin.processingFee || 0) + Number(fin.totalInterestAmount || 0);
      const extraCharges = procPlusInterest > 0 ? procPlusInterest : Math.max(0, originalPlanPayable - saleBal);
      if (extraCharges > 0) {
        generatedDocs.push({
          ledgerId: makeLedgerId('FCHG'),
          customerId: party.customerId,
          customerName: party.customerName,
          customerPhone: party.customerPhone,
          date: new Date(validFinDate.getTime() + 2000),
          transactionType: 'DEBIT',
          category: 'FINANCE_CHARGES',
          referenceNo: `${fin.financeId}-CHG`,
          debitAmount: extraCharges,
          creditAmount: 0,
          vehicleId: fin.vehicleId || '',
          vehicleRegNo: regNo,
          vehicleName: fin.vehicleName || '',
          paymentMode: fin.emiSource || 'Showroom Finance',
          notes: `Finance Charges (${fin.financeId}) · Proc Fee ₹${Number(fin.processingFee || 0).toLocaleString('en-IN')} + Plan Interest ₹${Number(fin.totalInterestAmount || 0).toLocaleString('en-IN')} (${fin.totalEMI} EMIs @ ₹${Number(fin.emiAmount || 0).toLocaleString('en-IN')}/mo)`,
          loggedBy: 'Finance Desk',
          isAutoSynced: true
        });
      }
    } else if (originalPlanPayable > 0) {
      generatedDocs.push({
        ledgerId: makeLedgerId('FIN'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: validFinDate,
        transactionType: 'DEBIT',
        category: 'FINANCE_DISBURSEMENT',
        referenceNo: fin.financeId,
        debitAmount: originalPlanPayable,
        creditAmount: 0,
        vehicleId: fin.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: fin.vehicleName || '',
        paymentMode: fin.emiSource || 'Showroom Finance',
        notes: `Finance Plan Created (${fin.financeId}) · ${fin.vehicleName || regNo} · ${fin.totalEMI} EMIs @ ₹${Number(fin.emiAmount || 0).toLocaleString('en-IN')}/mo`,
        loggedBy: 'Finance Desk',
        isAutoSynced: true
      });
    }

    // Late Fees & Manual Overdue Charges
    const autoLog = Array.isArray(fin.overdueInterestLog) ? fin.overdueInterestLog : [];
    const manualLog = Array.isArray(fin.manualOverdueLog) ? fin.manualOverdueLog : [];
    let loggedLateSum = 0;

    autoLog.forEach((log, idx) => {
      const amt = Number(log.interestAmount || 0);
      if (amt <= 0) return;
      loggedLateSum += amt;
      const ref = `${fin.financeId}-LATE-${log.emiNumber || idx + 1}`;
      syncedRefs.add(ref);
      const dt = new Date(log.cycleDate || validFinDate);
      generatedDocs.push({
        ledgerId: makeLedgerId('LATE'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: Number.isNaN(dt.getTime()) ? validFinDate : new Date(dt.getTime() + 3000),
        transactionType: 'DEBIT',
        category: 'LATE_FEE',
        referenceNo: ref,
        debitAmount: amt,
        creditAmount: 0,
        vehicleId: fin.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: fin.vehicleName || '',
        paymentMode: 'System Policy',
        notes: `${log.reason || `Late Fee for EMI #${log.emiNumber || idx + 1}`} (${fin.financeId})`,
        loggedBy: 'Finance Policy',
        isAutoSynced: true
      });
    });

    manualLog.forEach((mlog, idx) => {
      const amt = Number(mlog.amount || 0);
      if (amt <= 0) return;
      loggedLateSum += amt;
      const ref = `${fin.financeId}-MCHG-${idx + 1}`;
      syncedRefs.add(ref);
      const dt = new Date(mlog.addedDate || validFinDate);
      generatedDocs.push({
        ledgerId: makeLedgerId('MCHG'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: Number.isNaN(dt.getTime()) ? validFinDate : new Date(dt.getTime() + 3000),
        transactionType: 'DEBIT',
        category: 'LATE_FEE',
        referenceNo: ref,
        debitAmount: amt,
        creditAmount: 0,
        vehicleId: fin.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: fin.vehicleName || '',
        paymentMode: 'Manual Entry',
        notes: `${mlog.reason || `Post-Tenure Overdue Interest (${mlog.months || 1} mo)`} (${fin.financeId})`,
        loggedBy: 'Admin',
        isAutoSynced: true
      });
    });

    // Reconcile any remaining overdueCharges/penalty if not individually listed in logs
    const totalOverduePenalty = Number(fin.overdueCharges || 0) + Number(fin.penalty || 0);
    if (totalOverduePenalty > loggedLateSum) {
      const delta = totalOverduePenalty - loggedLateSum;
      const ref = `${fin.financeId}-OVD`;
      syncedRefs.add(ref);
      generatedDocs.push({
        ledgerId: makeLedgerId('OVD'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: new Date(validFinDate.getTime() + 3500),
        transactionType: 'DEBIT',
        category: 'LATE_FEE',
        referenceNo: ref,
        debitAmount: delta,
        creditAmount: 0,
        vehicleId: fin.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: fin.vehicleName || '',
        paymentMode: 'System Policy',
        notes: `Late / Overdue Fee Balance (${fin.financeId})`,
        loggedBy: 'Finance Policy',
        isAutoSynced: true
      });
    }

    // EMI & Late Fee Payments collected in paymentHistory
    const payments = Array.isArray(fin.paymentHistory) ? fin.paymentHistory : [];
    payments.forEach((p, idx) => {
      const amt = Number(p.amount || 0);
      if (amt <= 0) return;
      const ref = p.receiptNo || p.paymentId || `${fin.financeId}-PAY-${idx + 1}`;
      syncedRefs.add(ref);
      const ovPaid = Number(p.overduePaidAmount || 0);
      const basePaid = Math.max(0, amt - ovPaid);
      const dt = new Date(p.date || validFinDate);
      const noteParts = [];
      if (basePaid > 0 && ovPaid > 0) {
        noteParts.push(`${p.targetEmiNumber ? `EMI #${p.targetEmiNumber}` : 'EMI'} (₹${basePaid.toLocaleString('en-IN')}) + Late Fee (₹${ovPaid.toLocaleString('en-IN')})`);
      } else if (ovPaid > 0 && basePaid === 0) {
        noteParts.push(`Late / Overdue Fee Payment #${ref}`);
      } else {
        noteParts.push(`EMI${p.targetEmiNumber ? ` #${p.targetEmiNumber}` : ''} Payment #${ref}`);
      }
      if (p.note) noteParts.push(p.note);

      generatedDocs.push({
        ledgerId: makeLedgerId('EMI'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: Number.isNaN(dt.getTime()) ? validFinDate : new Date(dt.getTime() + 4000 + idx),
        transactionType: 'CREDIT',
        category: ovPaid > 0 && basePaid === 0 ? 'LATE_FEE' : 'EMI_PAYMENT',
        referenceNo: ref,
        debitAmount: 0,
        creditAmount: amt,
        vehicleId: fin.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: fin.vehicleName || '',
        paymentMode: p.paymentMode || 'Cash',
        notes: noteParts.join(' · '),
        loggedBy: 'Finance Desk',
        isAutoSynced: true
      });
    });

    if (rebate > 0) {
      generatedDocs.push({
        ledgerId: makeLedgerId('REB'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: new Date((fin.emiPaymentDate ? new Date(fin.emiPaymentDate) : validFinDate).getTime() + 5000),
        transactionType: 'CREDIT',
        category: 'REFUND',
        referenceNo: `${fin.financeId}-REBATE`,
        debitAmount: 0,
        creditAmount: rebate,
        vehicleId: fin.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: fin.vehicleName || '',
        paymentMode: 'Foreclosure',
        notes: `Early Closure Interest Rebate (${fin.financeId})`,
        loggedBy: 'Finance Desk',
        isAutoSynced: true
      });
    }
  }

  // 3. Refinance & Cash Loans (Module 3) — Skip auto-created Sale balance mirrors so nothing double-counts!
  for (const loan of loans) {
    const party = resolveParty(loan.customerId, loan.customer || loan.customerName, loan.customerPhone);
    const regNo = normalizeReg(loan.registrationNumber);
    const keyById = `${party.customerId}::${regNo}`;
    const keyByName = `${normalizeName(party.customerName)}::${regNo}`;

    const isAutoSaleMirror =
      (loan.remarks || '').startsWith('Auto-created vehicle finance file') ||
      (loan.loanType === 'Refinance' && regNo && (saleKeys.has(keyById) || saleKeys.has(keyByName) || financeKeys.has(keyById) || financeKeys.has(keyByName)));

    const lDate = new Date(loan.loanDate || loan.createdAt || Date.now());
    const validLoanDate = Number.isNaN(lDate.getTime()) ? new Date(loan.createdAt || Date.now()) : lDate;

    syncedRefs.add(loan.loanId);
    syncedRefs.add(`${loan.loanId}-REBATE`);
    const loanRebate = Number(loan.foreclosureRebate || 0);
    if (!isAutoSaleMirror) {
      const principalOrPayable = Number(loan.totalPayable || loan.loanAmount || 0) + loanRebate;
      if (principalOrPayable > 0) {
        generatedDocs.push({
          ledgerId: makeLedgerId('LON'),
          customerId: party.customerId,
          customerName: party.customerName,
          customerPhone: party.customerPhone,
          date: validLoanDate,
          transactionType: 'DEBIT',
          category: 'LOAN_ADVANCE',
          referenceNo: loan.loanId,
          debitAmount: principalOrPayable,
          creditAmount: 0,
          vehicleId: loan.vehicleId || '',
          vehicleRegNo: regNo,
          vehicleName: loan.vehicleName || '',
          paymentMode: loan.disbursementMode === 'Cash in Hand' ? 'Cash' : (loan.disbursementMode || loan.emiSource || 'Cash'),
          notes: `${loan.loanType || 'Cash Loan'} (${loan.loanId}) · Cash in Hand ₹${Number(loan.loanAmount || 0).toLocaleString('en-IN')}${Number(loan.processingFee || 0) > 0 ? ` + Proc Fee ₹${Number(loan.processingFee).toLocaleString('en-IN')}` : ''}`,
          loggedBy: 'Loan Desk',
          isAutoSynced: true
        });
      }

      let loggedLoanLate = 0;
      (Array.isArray(loan.overdueInterestLog) ? loan.overdueInterestLog : []).forEach((log, idx) => {
        const amt = Number(log.interestAmount || 0);
        if (amt <= 0) return;
        loggedLoanLate += amt;
        const ref = `${loan.loanId}-LATE-${log.emiNumber || idx + 1}`;
        syncedRefs.add(ref);
        const dt = new Date(log.cycleDate || validLoanDate);
        generatedDocs.push({
          ledgerId: makeLedgerId('LLATE'),
          customerId: party.customerId,
          customerName: party.customerName,
          customerPhone: party.customerPhone,
          date: Number.isNaN(dt.getTime()) ? validLoanDate : new Date(dt.getTime() + 1000),
          transactionType: 'DEBIT',
          category: 'LATE_FEE',
          referenceNo: ref,
          debitAmount: amt,
          creditAmount: 0,
          vehicleId: loan.vehicleId || '',
          vehicleRegNo: regNo,
          vehicleName: loan.vehicleName || '',
          paymentMode: 'System Policy',
          notes: `${log.reason || `Late Fee for EMI #${log.emiNumber || idx + 1}`} (${loan.loanId})`,
          loggedBy: 'Loan Policy',
          isAutoSynced: true
        });
      });

      (Array.isArray(loan.manualOverdueLog) ? loan.manualOverdueLog : []).forEach((mlog, idx) => {
        const amt = Number(mlog.amount || 0);
        if (amt <= 0) return;
        loggedLoanLate += amt;
        const ref = `${loan.loanId}-MCHG-${idx + 1}`;
        syncedRefs.add(ref);
        const dt = new Date(mlog.addedDate || validLoanDate);
        generatedDocs.push({
          ledgerId: makeLedgerId('LMCHG'),
          customerId: party.customerId,
          customerName: party.customerName,
          customerPhone: party.customerPhone,
          date: Number.isNaN(dt.getTime()) ? validLoanDate : new Date(dt.getTime() + 1000),
          transactionType: 'DEBIT',
          category: 'LATE_FEE',
          referenceNo: ref,
          debitAmount: amt,
          creditAmount: 0,
          vehicleId: loan.vehicleId || '',
          vehicleRegNo: regNo,
          vehicleName: loan.vehicleName || '',
          paymentMode: 'Manual Entry',
          notes: `${mlog.reason || `Post-Tenure Overdue Interest (${mlog.months || 1} mo)`} (${loan.loanId})`,
          loggedBy: 'Admin',
          isAutoSynced: true
        });
      });

      const lPen = Number(loan.penalty || 0) + Number(loan.overdueCharges || 0);
      if (lPen > loggedLoanLate) {
        const delta = lPen - loggedLoanLate;
        syncedRefs.add(`${loan.loanId}-PEN`);
        generatedDocs.push({
          ledgerId: makeLedgerId('LPEN'),
          customerId: party.customerId,
          customerName: party.customerName,
          customerPhone: party.customerPhone,
          date: new Date(validLoanDate.getTime() + 1000),
          transactionType: 'DEBIT',
          category: 'LATE_FEE',
          referenceNo: `${loan.loanId}-PEN`,
          debitAmount: delta,
          creditAmount: 0,
          vehicleId: loan.vehicleId || '',
          vehicleRegNo: regNo,
          vehicleName: loan.vehicleName || '',
          paymentMode: 'System Policy',
          notes: `Loan Overdue / Late Fee (${loan.loanId})`,
          loggedBy: 'Loan Desk',
          isAutoSynced: true
        });
      }
    }

    const loanPays = Array.isArray(loan.paymentHistory) ? loan.paymentHistory : [];
    loanPays.forEach((p, idx) => {
      const amt = Number(p.amount || 0);
      if (amt <= 0) return;
      const ref = p.receiptNo || p.paymentId || `${loan.loanId}-PAY-${idx + 1}`;
      syncedRefs.add(ref);
      const dt = new Date(p.date || validLoanDate);
      const ovPaid = Number(p.overduePaidAmount || 0);
      const basePaid = Math.max(0, amt - ovPaid);
      generatedDocs.push({
        ledgerId: makeLedgerId('LPAY'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: Number.isNaN(dt.getTime()) ? validLoanDate : new Date(dt.getTime() + 2000 + idx),
        transactionType: 'CREDIT',
        category: ovPaid > 0 && basePaid === 0 ? 'LATE_FEE' : 'EMI_PAYMENT',
        referenceNo: ref,
        debitAmount: 0,
        creditAmount: amt,
        vehicleId: loan.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: loan.vehicleName || '',
        paymentMode: p.paymentMode || 'Cash',
        notes: `${loan.loanType || 'Loan'} Repayment #${ref} (${loan.loanId})${ovPaid > 0 ? ` · Incl. Late Fee ₹${ovPaid.toLocaleString('en-IN')}` : ''}`,
        loggedBy: 'Loan Desk',
        isAutoSynced: true
      });
    });

    if (loanRebate > 0) {
      generatedDocs.push({
        ledgerId: makeLedgerId('LREB'),
        customerId: party.customerId,
        customerName: party.customerName,
        customerPhone: party.customerPhone,
        date: new Date((loan.emiPaymentDate ? new Date(loan.emiPaymentDate) : validLoanDate).getTime() + 3000),
        transactionType: 'CREDIT',
        category: 'REFUND',
        referenceNo: `${loan.loanId}-REBATE`,
        debitAmount: 0,
        creditAmount: loanRebate,
        vehicleId: loan.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: loan.vehicleName || '',
        paymentMode: 'Foreclosure',
        notes: `Early Closure Interest Rebate (${loan.loanId})`,
        loggedBy: 'Loan Desk',
        isAutoSynced: true
      });
    }
  }

  // 4. Customer Workshop Repairs (Exclude Showroom Pre-Delivery Refurbishment & Dealership Warranty)
  for (const rep of repairs) {
    const isCustomerRepair =
      rep.workflowType === 'CUSTOMER_WORKSHOP' ||
      (rep.isWarrantyClaim && rep.warrantyClaimDetails?.costBorneBy === 'Customer');
    if (!isCustomerRepair || rep.isGoodwill || rep.customerName === 'Showroom Stock Vehicle') continue;
    const cost = Number(rep.totalRepairCost || 0);
    if (cost <= 0) continue;

    const party = resolveParty(rep.customerId, rep.customerName, rep.customerPhone);
    const regNo = normalizeReg(rep.registrationNumber);
    const ref = rep.jobCardNumber || rep.repairId;
    syncedRefs.add(ref);
    const rDate = new Date(rep.repairDate || rep.createdAt || Date.now());

    generatedDocs.push({
      ledgerId: makeLedgerId('REP'),
      customerId: party.customerId,
      customerName: party.customerName,
      customerPhone: party.customerPhone,
      date: Number.isNaN(rDate.getTime()) ? new Date() : rDate,
      transactionType: 'DEBIT',
      category: 'REPAIR_BILL',
      referenceNo: ref,
      debitAmount: cost,
      creditAmount: 0,
      vehicleId: rep.vehicleId || '',
      vehicleRegNo: regNo,
      vehicleName: rep.vehicleName || '',
      paymentMode: 'Workshop',
      notes: `Workshop Bill ${ref} · ${rep.repairDescription || rep.repairType || 'Vehicle Service'} (${regNo})`,
      loggedBy: rep.technicianName || 'Workshop Desk',
      isAutoSynced: true
    });
  }

  // 5. Remove old auto-synced / duplicate entries; keep genuine manual entries and unify their customerId
  const idsToDelete = [];
  const manualUpdates = [];
  for (const e of existingEntries) {
    const isLegacyBrokenCust = String(e.customerId || '').startsWith('cust-') || String(e.referenceNo || '').startsWith('INV-') || String(e.referenceNo || '').startsWith('MDA-FIN-') || String(e.referenceNo || '').startsWith('MDA-REC-') || String(e.referenceNo || '').startsWith('MDA-CASH-') || String(e.referenceNo || '').startsWith('MDA-REFIN-') || String(e.referenceNo || '').startsWith('MDA-LOAN-');
    if (e.isAutoSynced || syncedRefs.has(e.referenceNo) || isLegacyBrokenCust) {
      idsToDelete.push(e._id);
    } else {
      const resolved = resolveParty(e.customerId, e.customerName, e.customerPhone);
      if (resolved.customerId !== e.customerId || resolved.customerName !== e.customerName) {
        manualUpdates.push({
          updateOne: {
            filter: { _id: e._id },
            update: {
              $set: {
                customerId: resolved.customerId,
                customerName: resolved.customerName,
                customerPhone: resolved.customerPhone || e.customerPhone || ''
              }
            }
          }
        });
      }
    }
  }

  if (idsToDelete.length > 0) {
    await LedgerEntry.deleteMany({ _id: { $in: idsToDelete } });
  }
  if (manualUpdates.length > 0) {
    await LedgerEntry.bulkWrite(manualUpdates);
  }
  if (generatedDocs.length > 0) {
    await LedgerEntry.insertMany(generatedDocs);
  }

  await recomputeAllRunningBalances();

  return {
    deletedCount: idsToDelete.length,
    insertedCount: generatedDocs.length,
    manualPreserved: manualUpdates.length
  };
};

exports.syncCustomerLedgers = syncCustomerLedgers;

// @desc Sync all Sales, Finance, Loans & Customer Repairs into LedgerEntry
exports.syncLedger = async (req, res) => {
  try {
    const result = await syncCustomerLedgers();
    logActivity({
      action: 'UPDATE',
      module: 'LEDGER',
      description: `Synchronized all Customer Ledger Passbooks (${result.insertedCount} entries across Sales, Finance, Loans & Repairs).`,
      severity: 'INFO',
      metadata: result,
      req
    });
    res.json({
      success: true,
      message: `Synchronized ${result.insertedCount} ledger transactions across Sales, Finance, Loans & Repairs.`,
      ...result
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get all ledger entries + Customer Khata Summaries + Vehicle & Calendar filters
exports.getAllLedgerEntries = async (req, res) => {
  try {
    const {
      search,
      customerId,
      vehicleRegNo,
      category,
      transactionType,
      fromDate,
      toDate,
      page = 1,
      limit = 100
    } = req.query;

    // Auto-bootstrap sync on first access if any Sales/Finance exist without synced entries
    const syncedCount = await LedgerEntry.countDocuments({ isAutoSynced: true });
    if (syncedCount === 0) {
      const [hasSales, hasFin] = await Promise.all([
        VehicleSale.countDocuments({}),
        FinanceAccount.countDocuments({})
      ]);
      if (hasSales > 0 || hasFin > 0) {
        await syncCustomerLedgers();
      }
    }

    const filter = {};
    if (transactionType && transactionType !== 'ALL') {
      filter.transactionType = transactionType;
    }
    if (category && category !== 'ALL') {
      filter.category = category;
    }
    if (customerId && customerId !== 'ALL') {
      filter.customerId = customerId;
    }
    if (vehicleRegNo && vehicleRegNo !== 'ALL') {
      filter.vehicleRegNo = normalizeReg(vehicleRegNo);
    }

    const startD = parseStartDate(fromDate);
    const endD = parseEndDate(toDate);
    if (startD || endD) {
      filter.date = {};
      if (startD) filter.date.$gte = startD;
      if (endD) filter.date.$lte = endD;
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { customerName: new RegExp(q, 'i') },
        { customerPhone: new RegExp(q, 'i') },
        { customerId: new RegExp(q, 'i') },
        { vehicleRegNo: new RegExp(q, 'i') },
        { vehicleName: new RegExp(q, 'i') },
        { referenceNo: new RegExp(q, 'i') },
        { notes: new RegExp(q, 'i') }
      ];
    }

    const total = await LedgerEntry.countDocuments(filter);
    const filteredAll = await LedgerEntry.find(filter).sort({ date: -1, createdAt: -1, _id: -1 });
    const startIdx = (Math.max(1, Number(page)) - 1) * Number(limit);
    const entries = filteredAll.slice(startIdx, startIdx + Number(limit));

    let filteredDebits = 0;
    let filteredCredits = 0;
    filteredAll.forEach((e) => {
      filteredDebits += Number(e.debitAmount || 0);
      filteredCredits += Number(e.creditAmount || 0);
    });

    // Global dealership-wide summaries & per-customer Khata aggregation
    const [allEntries, finances, sales, customers] = await Promise.all([
      LedgerEntry.find({}).sort({ date: 1, createdAt: 1, _id: 1 }),
      FinanceAccount.find({}),
      VehicleSale.find({}),
      Customer.find({})
    ]);

    const customerPhoneMap = new Map();
    customers.forEach((c) => {
      if (c.customerId && c.mobile && c.mobile !== '0000000000') {
        customerPhoneMap.set(c.customerId, c.mobile);
      }
    });

    let totalDebits = 0;
    let totalCredits = 0;
    const summaryMap = new Map();
    const vehicleMap = new Map();

    allEntries.forEach((e) => {
      const dr = Number(e.debitAmount || 0);
      const cr = Number(e.creditAmount || 0);
      totalDebits += dr;
      totalCredits += cr;

      if (e.vehicleRegNo) {
        const reg = normalizeReg(e.vehicleRegNo);
        if (!vehicleMap.has(reg)) {
          vehicleMap.set(reg, {
            registrationNumber: reg,
            vehicleName: e.vehicleName || '',
            customerId: e.customerId,
            customerName: e.customerName
          });
        }
      }

      const cid = e.customerId || e.customerName;
      if (!summaryMap.has(cid)) {
        summaryMap.set(cid, {
          customerId: cid,
          customerName: e.customerName || 'Customer',
          customerPhone: e.customerPhone || customerPhoneMap.get(cid) || '',
          vehicles: [],
          vehicleSet: new Set(),
          totalDebits: 0,
          totalCredits: 0,
          netBalance: 0,
          vehicleSalesTotal: 0,
          downPaymentsTotal: 0,
          financeChargesTotal: 0,
          emiPaidTotal: 0,
          lateFeesTotal: 0,
          repairsTotal: 0,
          loansTotal: 0,
          transactionCount: 0,
          lastTransactionDate: e.date,
          lastTransactionNote: e.notes || '',
          activeEmiRemaining: 0
        });
      }

      const s = summaryMap.get(cid);
      if (e.customerPhone && !s.customerPhone) s.customerPhone = e.customerPhone;
      s.totalDebits += dr;
      s.totalCredits += cr;
      s.netBalance = s.totalDebits - s.totalCredits;
      s.transactionCount += 1;
      if (!s.lastTransactionDate || new Date(e.date) >= new Date(s.lastTransactionDate)) {
        s.lastTransactionDate = e.date;
        s.lastTransactionNote = e.notes || '';
      }
      if (e.vehicleRegNo && !s.vehicleSet.has(e.vehicleRegNo)) {
        s.vehicleSet.add(e.vehicleRegNo);
        s.vehicles.push({ regNo: e.vehicleRegNo, name: e.vehicleName || '' });
      }

      if (e.category === 'VEHICLE_SALE' || e.category === 'SALE') s.vehicleSalesTotal += dr;
      else if (e.category === 'DOWN_PAYMENT') s.downPaymentsTotal += cr;
      else if (e.category === 'FINANCE_CHARGES' || e.category === 'FINANCE_DISBURSEMENT') s.financeChargesTotal += dr;
      else if (e.category === 'EMI_PAYMENT' || e.category === 'EMI') s.emiPaidTotal += cr;
      else if (e.category === 'LATE_FEE' || e.category === 'PENALTY') s.lateFeesTotal += dr;
      else if (e.category === 'REPAIR_BILL' || e.category === 'REPAIR' || e.category === 'SPARE_PARTS') s.repairsTotal += dr;
      else if (e.category === 'LOAN_ADVANCE') s.loansTotal += dr;
    });

    // Attach EMI count progress from FinanceAccount
    finances.forEach((f) => {
      const s = summaryMap.get(f.customerId) || Array.from(summaryMap.values()).find((x) => normalizeName(x.customerName) === normalizeName(f.customer));
      if (s) {
        const paidCount = (f.emiSchedule || []).filter((i) => i.status === 'Paid').length;
        s.emiProgress = `${paidCount}/${f.totalEMI || (f.emiSchedule || []).length} EMIs`;
        s.nextDueDate = (f.emiSchedule || []).find((i) => i.status !== 'Paid')?.dueDate || null;
        s.activeEmiRemaining += Number(f.outstandingAmount || 0);
      }
    });

    // Filter customerSummaries by search / customerId / vehicleRegNo if selected
    let customerSummaries = Array.from(summaryMap.values()).map(({ vehicleSet, ...rest }) => rest);
    customerSummaries.sort((a, b) => (b.netBalance - a.netBalance) || (new Date(b.lastTransactionDate) - new Date(a.lastTransactionDate)));

    if (vehicleRegNo && vehicleRegNo !== 'ALL') {
      const reg = normalizeReg(vehicleRegNo);
      customerSummaries = customerSummaries.filter((c) => c.vehicles.some((v) => v.regNo === reg));
    }
    if (customerId && customerId !== 'ALL') {
      customerSummaries = customerSummaries.filter((c) => c.customerId === customerId);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      customerSummaries = customerSummaries.filter((c) =>
        (c.customerName || '').toLowerCase().includes(q) ||
        (c.customerPhone || '').toLowerCase().includes(q) ||
        (c.customerId || '').toLowerCase().includes(q) ||
        c.vehicles.some((v) => (v.regNo || '').toLowerCase().includes(q) || (v.name || '').toLowerCase().includes(q))
      );
    }

    // Also include sales vehicle names on vehicleList if missing
    sales.forEach((s) => {
      const reg = normalizeReg(s.registrationNo);
      if (reg && vehicleMap.has(reg) && !vehicleMap.get(reg).vehicleName) {
        vehicleMap.get(reg).vehicleName = s.vehicleName || '';
      }
    });

    const customersWithBalance = Array.from(summaryMap.values()).filter((c) => c.netBalance > 0).length;

    res.json({
      data: entries,
      total,
      filteredSummary: {
        totalDebits: filteredDebits,
        totalCredits: filteredCredits,
        netBalance: filteredDebits - filteredCredits,
        count: total
      },
      summary: {
        totalDebits,
        totalCredits,
        netReceivable: totalDebits - totalCredits,
        totalCustomers: summaryMap.size,
        customersWithBalance
      },
      customerSummaries,
      vehiclesList: Array.from(vehicleMap.values()),
      page: Number(page),
      pages: Math.max(1, Math.ceil(total / Number(limit)))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get full Customer 360° Passbook Statement with Opening Balance, Date/Vehicle Filters & Linked Deals
exports.getCustomerLedger = async (req, res) => {
  try {
    const { customerId } = req.params;
    const { fromDate, toDate, vehicleRegNo, category, transactionType } = req.query;

    const syncedCount = await LedgerEntry.countDocuments({ isAutoSynced: true });
    if (syncedCount === 0) {
      await syncCustomerLedgers();
    }

    const customer = await Customer.findOne({
      $or: [
        { customerId },
        { _id: customerId.match(/^[0-9a-fA-F]{24}$/) ? customerId : null },
        { mobile: customerId },
        { name: new RegExp(`^${customerId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      ]
    });

    const canonicalId = customer?.customerId || customerId;
    const canonicalName = customer?.name || customerId;
    const nameRegex = new RegExp(`^${canonicalName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

    const baseMatch = {
      $or: [
        { customerId: canonicalId },
        { customerId },
        { customerName: nameRegex }
      ]
    };
    if (vehicleRegNo && vehicleRegNo !== 'ALL') {
      baseMatch.vehicleRegNo = normalizeReg(vehicleRegNo);
    }

    // Fetch all customer entries chronologically to calculate Opening Balance before `fromDate`
    const allCustomerEntries = await LedgerEntry.find(baseMatch).sort({ date: 1, createdAt: 1, _id: 1 });

    const startD = parseStartDate(fromDate);
    const endD = parseEndDate(toDate);

    let openingBalance = 0;
    let allTimeDebits = 0;
    let allTimeCredits = 0;
    const categoryTotals = {
      vehicleSales: 0,
      downPayments: 0,
      financeCharges: 0,
      emiPaid: 0,
      lateFees: 0,
      repairs: 0,
      loans: 0
    };

    const customerVehiclesMap = new Map();
    const filteredEntries = [];
    let running = 0;

    for (const e of allCustomerEntries) {
      const dr = Number(e.debitAmount || 0);
      const cr = Number(e.creditAmount || 0);
      allTimeDebits += dr;
      allTimeCredits += cr;

      if (e.vehicleRegNo) {
        const reg = normalizeReg(e.vehicleRegNo);
        if (!customerVehiclesMap.has(reg)) {
          customerVehiclesMap.set(reg, { registrationNumber: reg, vehicleName: e.vehicleName || '' });
        }
      }

      if (e.category === 'VEHICLE_SALE' || e.category === 'SALE') categoryTotals.vehicleSales += dr;
      else if (e.category === 'DOWN_PAYMENT') categoryTotals.downPayments += cr;
      else if (e.category === 'FINANCE_CHARGES' || e.category === 'FINANCE_DISBURSEMENT') categoryTotals.financeCharges += dr;
      else if (e.category === 'EMI_PAYMENT' || e.category === 'EMI') categoryTotals.emiPaid += cr;
      else if (e.category === 'LATE_FEE' || e.category === 'PENALTY') categoryTotals.lateFees += dr;
      else if (e.category === 'REPAIR_BILL' || e.category === 'REPAIR' || e.category === 'SPARE_PARTS') categoryTotals.repairs += dr;
      else if (e.category === 'LOAN_ADVANCE') categoryTotals.loans += dr;

      const entryTime = new Date(e.date).getTime();
      if (startD && entryTime < startD.getTime()) {
        openingBalance += (dr - cr);
        continue;
      }
      if (endD && entryTime > endD.getTime()) {
        continue;
      }
      if (category && category !== 'ALL' && e.category !== category) {
        continue;
      }
      if (transactionType && transactionType !== 'ALL' && e.transactionType !== transactionType) {
        continue;
      }

      // If no extra category/type subfilter, compute passbook running balance cleanly starting from openingBalance
      running = (filteredEntries.length === 0 ? openingBalance : running) + dr - cr;
      const obj = e.toObject ? e.toObject() : { ...e };
      obj.periodRunningBalance = running;
      filteredEntries.push(obj);
    }

    let totalDebits = 0;
    let totalCredits = 0;
    filteredEntries.forEach((e) => {
      totalDebits += Number(e.debitAmount || 0);
      totalCredits += Number(e.creditAmount || 0);
    });
    const netClosingBalance = openingBalance + totalDebits - totalCredits;

    // Fetch linked deals across Sales, Finance, Loans & Customer Repairs for the 360° Customer Card
    const dealMatch = {
      $or: [
        { customerId: canonicalId },
        { customerName: nameRegex },
        { customer: nameRegex }
      ]
    };
    const [sales, finances, loans, repairs] = await Promise.all([
      VehicleSale.find(dealMatch).sort({ saleDate: -1 }),
      FinanceAccount.find(dealMatch).sort({ financeDate: -1 }),
      LoanRecord.find(dealMatch).sort({ loanDate: -1 }),
      VehicleRepair.find({ ...dealMatch, workflowType: 'CUSTOMER_WORKSHOP' }).sort({ repairDate: -1 })
    ]);

    res.json({
      customer: customer || {
        customerId: canonicalId,
        name: allCustomerEntries[0]?.customerName || canonicalName,
        mobile: allCustomerEntries[0]?.customerPhone || ''
      },
      summary: {
        openingBalance,
        totalDebits,
        totalCredits,
        netClosingBalance,
        allTimeDebits,
        allTimeCredits,
        allTimeBalance: allTimeDebits - allTimeCredits,
        categoryTotals,
        status: netClosingBalance > 0
          ? 'Customer Owes Dealership'
          : (netClosingBalance < 0 ? 'Dealership Owes Customer' : 'Settled / Nil Balance')
      },
      vehicles: Array.from(customerVehiclesMap.values()),
      deals: {
        sales,
        financeAccounts: finances,
        loans: loans.filter((l) => !(l.remarks || '').startsWith('Auto-created vehicle finance file') || (l.paymentHistory && l.paymentHistory.length > 0)),
        repairs
      },
      entries: filteredEntries
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Post manual ledger adjustment / debit / credit entry
exports.createLedgerEntry = async (req, res) => {
  try {
    const {
      customerId,
      customerName,
      customerPhone,
      date,
      transactionType,
      category = 'OTHER',
      amount,
      referenceNo,
      vehicleRegNo,
      paymentMode = 'Cash',
      notes
    } = req.body;

    if (!customerId || !transactionType || !amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Customer ID, Transaction Type (DEBIT/CREDIT), and positive Amount are required' });
    }

    const ref = referenceNo || `MDA-ADJ-${Date.now().toString().slice(-6)}`;
    const entry = await financialService.recordLedgerTransaction({
      customerId,
      customerName: customerName || 'Valued Customer',
      customerPhone,
      date: date ? new Date(date) : new Date(),
      transactionType,
      category,
      amount: Number(amount),
      referenceNo: ref,
      vehicleRegNo: normalizeReg(vehicleRegNo),
      paymentMode,
      notes,
      loggedBy: req.user?.name || 'Admin'
    });

    await recomputeAllRunningBalances(entry.customerId);

    logActivity({
      action: transactionType === 'CREDIT' ? 'PAYMENT' : 'CREATE',
      module: 'LEDGER',
      description: `Posted manual ledger ${transactionType} of ₹${Number(amount).toLocaleString('en-IN')} for ${customerName || customerId} (${category}) · Ref #${ref}.`,
      entityId: ref,
      entityType: 'LedgerEntry',
      severity: 'SUCCESS',
      metadata: { customerId: entry.customerId, transactionType, category, amount: Number(amount), vehicleRegNo },
      req
    });

    res.status(201).json({
      success: true,
      data: entry
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
