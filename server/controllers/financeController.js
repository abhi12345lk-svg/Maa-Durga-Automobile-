const FinanceAccount = require('../models/FinanceAccount');
const Vehicle = require('../models/Vehicle');
const VehicleSale = require('../models/VehicleSale');
const Customer = require('../models/Customer');
const financialService = require('../services/financialService');
const { logActivity } = require('../services/activityLogger');

const attachSalePricing = async (accounts) => {
  const list = Array.isArray(accounts) ? accounts : [accounts];
  const regNos = list.map(a => (a?.registrationNumber || '').trim().toUpperCase()).filter(Boolean);
  const vehIds = list.map(a => (a?.vehicleId || '').trim()).filter(Boolean);

  const [sales, vehicles] = await Promise.all([
    (regNos.length || vehIds.length)
      ? VehicleSale.find({
          $or: [
            ...(regNos.length ? [{ registrationNo: { $in: regNos } }] : []),
            ...(vehIds.length ? [{ vehicleId: { $in: vehIds } }] : [])
          ]
        }).sort({ createdAt: -1 }).lean()
      : [],
    (regNos.length || vehIds.length)
      ? Vehicle.find({
          $or: [
            ...(regNos.length ? [{ registrationNumber: { $in: regNos } }] : []),
            ...(vehIds.length ? [{ vehicleId: { $in: vehIds } }] : [])
          ]
        }).lean()
      : []
  ]);

  const enriched = list.map(acc => {
    const obj = typeof acc.toObject === 'function' ? acc.toObject() : { ...acc };
    const reg = (obj.registrationNumber || '').trim().toUpperCase();
    const vid = (obj.vehicleId || '').trim();
    const sale = sales.find(s => (reg && (s.registrationNo || '').trim().toUpperCase() === reg) || (vid && s.vehicleId === vid));
    const veh = vehicles.find(v => (reg && (v.registrationNumber || '').trim().toUpperCase() === reg) || (vid && v.vehicleId === vid));

    const finAmt = Number(obj.financeAmount || 0);
    const salePrice = Number(obj.vehiclePrice || obj.sellingPrice || sale?.totalAmount || sale?.sellingPrice || veh?.sellingPrice || veh?.price || 0);
    const downPay = Number(obj.downPayment || sale?.downPayment || sale?.paidAmount || (salePrice > finAmt ? salePrice - finAmt : 0));

    obj.vehiclePrice = salePrice || (downPay > 0 ? finAmt + downPay : 0);
    obj.downPayment = downPay;
    obj.saleInvoiceNo = sale?.invoiceNo || obj.saleInvoiceNo || '';
    return obj;
  });

  return Array.isArray(accounts) ? enriched : enriched[0];
};

const applyLoanTermsAndSchedule = async (account, terms = {}) => {
  const newTenure = Math.max(1, Math.min(84, Number(terms.tenureMonths || account.totalEMI || 10)));
  const priced = await attachSalePricing(account);
  const vPrice = terms.vehiclePrice !== undefined ? Math.max(0, Number(terms.vehiclePrice)) : Number(priced.vehiclePrice || 0);
  const dPay = terms.downPayment !== undefined ? Math.max(0, Number(terms.downPayment)) : Number(priced.downPayment || 0);
  const baseLoan = vPrice > 0 ? Math.max(0, vPrice - dPay) : Number(account.baseLoanAmount || account.financeAmount || 0);
  const procPct = terms.processingFeePercent !== undefined ? Math.max(0, Number(terms.processingFeePercent)) : Number(account.processingFeePercent ?? 10);
  const procFee = (terms.processingFee !== undefined && terms.processingFee !== '')
    ? Math.max(0, Number(terms.processingFee))
    : Math.round(baseLoan * (procPct / 100));
  const netPrincipal = (vPrice > 0 || procFee > 0) ? (baseLoan + procFee) : Number(account.financeAmount || 0);
  const mRate = terms.monthlyInterestRate !== undefined
    ? Math.max(0, Number(terms.monthlyInterestRate))
    : Number(account.monthlyInterestRate ?? 2);

  const prevPaidDates = (account.emiSchedule || []).map(i => i.paymentDate || null);
  const prevReceiptNos = (account.emiSchedule || []).map(i => i.receiptNo || '');
  const parsedFirst = terms.firstDueDate
    ? new Date(`${String(terms.firstDueDate).slice(0, 10)}T12:00:00`)
    : (account.firstDueDate ? new Date(account.firstDueDate) : null);
  const dueDay = (parsedFirst && !Number.isNaN(parsedFirst.getTime()))
    ? parsedFirst.getDate()
    : Number(account.emiDueDate || (account.financeDate ? new Date(account.financeDate).getDate() : 5));
  const { totalPayable, emiAmount, monthlyInterestAmount, totalInterestAmount, schedule: freshSched } = financialService.generateEmiSchedule(
    netPrincipal,
    newTenure,
    mRate * 12,
    account.financeDate || new Date(),
    dueDay,
    mRate,
    parsedFirst
  );
  const prevSchedulePaid = (account.emiSchedule || []).reduce((s, i) => s + Number(i.paidAmount || 0), 0);
  let remainingPaid = prevSchedulePaid > 0 ? prevSchedulePaid : Math.min(Number(account.totalPaid || 0), totalPayable);
  freshSched.forEach((inst, idx) => {
    if (remainingPaid <= 0) return;
    const allocate = Math.min(inst.amount, remainingPaid);
    inst.paidAmount = allocate;
    inst.status = allocate >= inst.amount ? 'Paid' : 'Partial';
    inst.paymentDate = prevPaidDates[idx] || account.emiPaymentDate || new Date();
    inst.receiptNo = prevReceiptNos[idx] || account.paymentHistory?.[idx]?.receiptNo || '';
    remainingPaid -= allocate;
  });

  account.vehiclePrice = vPrice;
  account.downPayment = dPay;
  account.baseLoanAmount = baseLoan;
  account.processingFeePercent = procPct;
  account.processingFee = procFee;
  account.financeAmount = netPrincipal;
  account.monthlyInterestRate = mRate;
  account.interestRate = Number((mRate * 12).toFixed(2));
  account.totalEMI = newTenure;
  account.totalTenureMonths = newTenure;
  if (parsedFirst && !Number.isNaN(parsedFirst.getTime())) {
    account.firstDueDate = parsedFirst;
    account.emiDueDate = dueDay;
  }
  account.emiAmount = emiAmount;
  account.monthlyInterestAmount = monthlyInterestAmount;
  account.totalInterestAmount = totalInterestAmount;
  account.totalPayable = totalPayable;
  account.emiSchedule = freshSched;
  account.bounceChargesTotal = 0;
  account.latePenalty = 0;
  account.penalty = 0;
  account.formulaConfigured = true;
};

const ensureFormulaUpgraded = async (accounts) => {
  for (const acc of accounts || []) {
    if (!acc || acc.accountClosedStatus === 'Closed' || acc.accountClosedStatus === 'Settled') continue;
    let needsSave = false;
    if (!acc.formulaConfigured) {
      await applyLoanTermsAndSchedule(acc, {
        processingFeePercent: Number(acc.processingFeePercent ?? 10),
        monthlyInterestRate: Number(acc.monthlyInterestRate ?? 2),
        tenureMonths: Number(acc.totalEMI || 10)
      });
      needsSave = true;
    }
    if (!acc.gracePolicyMigrated) {
      acc.graceDays = 7;
      acc.lateFeePerMonth = 200;
      acc.gracePolicyMigrated = true;
      needsSave = true;
    }
    if (needsSave) {
      financialService.applyGracePenalty(acc);
      await acc.save();
    }
  }
};

const generateFinanceId = async () => {
  const count = await FinanceAccount.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MDA-FIN-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get all finance accounts
exports.getFinanceAccounts = async (req, res) => {
  try {
    const { status, seizureStatus, search, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (status) filter.accountClosedStatus = status;
    if (seizureStatus) filter.vehicleSeizedStatus = seizureStatus;

    if (search) {
      const q = search.trim();
      filter.$or = [
        { financeId: new RegExp(q, 'i') },
        { registrationNumber: new RegExp(q, 'i') },
        { customer: new RegExp(q, 'i') },
        { customerName: new RegExp(q, 'i') },
        { emiSource: new RegExp(q, 'i') }
      ];
    }

    const total = await FinanceAccount.countDocuments(filter);
    const accounts = await FinanceAccount.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    await ensureFormulaUpgraded(accounts);
    await financialService.sweepGracePenalties(accounts);

    // Stats
    const activeCount = await FinanceAccount.countDocuments({ accountClosedStatus: 'Active' });
    const seizedCount = await FinanceAccount.countDocuments({ vehicleSeizedStatus: 'Seized' });

    let totalDisbursed = 0;
    let totalOutstanding = 0;
    accounts.forEach(a => {
      totalDisbursed += Number(a.financeAmount || 0);
      totalOutstanding += Number(a.outstandingAmount || 0);
    });

    const enrichedAccounts = await attachSalePricing(accounts);

    res.json({
      data: enrichedAccounts,
      total,
      stats: {
        activeCount,
        seizedCount,
        totalDisbursed,
        totalOutstanding
      },
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get single finance account by ID
exports.getFinanceAccountById = async (req, res) => {
  try {
    const { id } = req.params;
    let account = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) account = await FinanceAccount.findById(id);
    if (!account) account = await FinanceAccount.findOne({ financeId: id });
    if (!account) return res.status(404).json({ error: 'Finance account not found' });
    await ensureFormulaUpgraded([account]);
    await financialService.sweepGracePenalties([account]);
    const enriched = await attachSalePricing(account);
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create a new finance account with automatic EMI schedule
exports.createFinanceAccount = async (req, res) => {
  try {
    const {
      registrationNumber,
      vehicleId,
      vehicleName,
      customer,
      customerId,
      customerPhone,
      financeDate,
      vehiclePrice = 0,
      downPayment = 0,
      processingFeePercent = 10,
      processingFee,
      financeAmount,
      monthlyInterestRate,
      interestRate,
      totalEMI = 10,
      emiDueDate = 5,
      emiSource = 'In-House Finance',
      graceDays = 7,
      lateFeePerMonth = 200,
      latePenalty = 0,
      remarks
    } = req.body;

    const regNo = (registrationNumber || '').trim().toUpperCase();
    const custName = (customer || req.body.customerName || '').trim();
    const vPrice = Math.max(0, Number(vehiclePrice || 0));
    const dPayment = Math.max(0, Number(downPayment || 0));
    const baseLoan = vPrice > 0 ? Math.max(0, vPrice - dPayment) : Math.max(0, Number(req.body.baseLoanAmount || financeAmount || 0));
    const procPct = Number(processingFeePercent ?? 10);
    const procFee = (processingFee !== undefined && processingFee !== '')
      ? Math.max(0, Number(processingFee))
      : (vPrice > 0 || req.body.processingFeePercent !== undefined ? Math.round(baseLoan * (procPct / 100)) : 0);
    const fAmount = (vPrice > 0 || procFee > 0) ? (baseLoan + procFee) : Math.max(0, Number(financeAmount || 0));
    const mRate = monthlyInterestRate !== undefined && monthlyInterestRate !== ''
      ? Number(monthlyInterestRate)
      : (interestRate !== undefined ? Number(interestRate) / 12 : 2);
    const annualRate = Number(interestRate ?? (mRate * 12));
    const tenure = Number(req.body.totalTenureMonths || totalEMI || 10);
    const firstDueObj = req.body.firstDueDate ? new Date(`${String(req.body.firstDueDate).slice(0, 10)}T12:00:00`) : null;
    const hasFirstDue = firstDueObj && !Number.isNaN(firstDueObj.getTime());
    const dueDay = hasFirstDue ? firstDueObj.getDate() : Number(emiDueDate || 5);
    const chosenGrace = [7, 15, 30].includes(Number(graceDays)) ? Number(graceDays) : 7;

    if (!regNo || !custName || !fAmount) {
      return res.status(400).json({ error: 'Registration Number, Customer Name, and Finance Amount are required' });
    }

    // Generate schedule
    const { totalPayable, emiAmount, monthlyInterestAmount, totalInterestAmount, schedule } = financialService.generateEmiSchedule(
      fAmount,
      tenure,
      annualRate,
      financeDate ? new Date(financeDate) : new Date(),
      dueDay,
      mRate,
      hasFirstDue ? firstDueObj : null
    );

    // Link vehicle
    const v = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicleId }
      ]
    });

    const financeId = await generateFinanceId();
    const account = await FinanceAccount.create({
      financeId,
      vehicleId: v?.vehicleId || vehicleId || '',
      registrationNumber: regNo,
      vehicleName: v ? `${v.make} ${v.model}` : (vehicleName || ''),
      customer: custName,
      customerName: custName,
      customerId: customerId || '',
      customerPhone: customerPhone || req.body.customerMobile || '',
      financeDate: financeDate ? new Date(financeDate) : new Date(),
      vehiclePrice: vPrice,
      downPayment: dPayment,
      baseLoanAmount: baseLoan,
      processingFeePercent: procPct,
      processingFee: procFee,
      financeAmount: fAmount,
      monthlyInterestRate: mRate,
      monthlyInterestAmount,
      totalInterestAmount,
      interestRate: annualRate,
      formulaConfigured: true,
      gracePolicyMigrated: true,
      totalEMI: tenure,
      firstDueDate: hasFirstDue ? firstDueObj : (schedule[0]?.dueDate || null),
      emiDueDate: dueDay,
      emiAmount,
      emiSource: req.body.financeProvider || emiSource,
      graceDays: chosenGrace,
      lateFeePerMonth: Math.max(0, Number(lateFeePerMonth ?? 200)),
      latePenalty: 0,
      totalPayable,
      totalPaid: 0,
      penalty: 0,
      overdueCharges: 0,
      outstandingAmount: totalPayable,
      accountClosedStatus: 'Active',
      vehicleSeizedStatus: 'Normal',
      emiSchedule: schedule,
      paymentHistory: [],
      remarks: remarks || req.body.notes || '',
      linkedVehicleId: v?._id
    });
    await ensureFormulaUpgraded([account]);
    await financialService.sweepGracePenalties([account]);

    const resolvedCid = await financialService.resolveCustomerId({
      customerId,
      customerName: custName,
      customerPhone: customerPhone || req.body.customerMobile || ''
    });
    if (resolvedCid && !account.customerId) {
      account.customerId = resolvedCid;
      await account.save().catch(() => {});
    }

    // Record Finance Charges / Disbursement in Customer Ledger
    if (resolvedCid) {
      const existingSale = await VehicleSale.findOne({ registrationNumber: regNo }).lean();
      const extraFinanceCharges = Math.max(0, Number(procFee || 0) + Number(totalInterestAmount || 0));
      const ledgerAmount = existingSale ? extraFinanceCharges : totalPayable;
      const ledgerCat = existingSale ? 'FINANCE_CHARGES' : 'FINANCE_DISBURSEMENT';
      if (ledgerAmount > 0) {
        await financialService.recordLedgerTransaction({
          customerId: resolvedCid,
          customerName: custName,
          customerPhone: customerPhone || '',
          transactionType: 'DEBIT',
          category: ledgerCat,
          amount: ledgerAmount,
          referenceNo: financeId,
          vehicleId: account.vehicleId,
          vehicleRegNo: regNo,
          date: financeDate ? new Date(financeDate) : new Date(),
          notes: existingSale
            ? `Finance Proc. Fee (₹${Number(procFee || 0).toLocaleString('en-IN')}) + ${tenure} Mo Interest (₹${Number(totalInterestAmount || 0).toLocaleString('en-IN')})`
            : `Vehicle Finance Sanctioned (${tenure} EMIs @ ₹${emiAmount}/mo)`
        });
      }
    }

    res.status(201).json({
      success: true,
      data: account
    });

    logActivity({
      action: 'CREATE',
      module: 'FINANCE',
      description: `Created Finance Plan #${financeId} for ${custName} (${regNo}): Net Financed ₹${fAmount.toLocaleString('en-IN')}, ${tenure} EMIs @ ₹${emiAmount}/mo.`,
      entityId: financeId,
      entityType: 'FinanceAccount',
      severity: 'SUCCESS',
      metadata: { financeAmount: fAmount, totalPayable, emiAmount, tenure },
      req
    });
  } catch (err) {
    console.error('Create finance account error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Collect full EMI payment (with optional late fee / overdue settlement)
exports.collectEmi = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      amount,
      paymentDate,
      paymentMode = 'Cash',
      penalty = 0,
      transactionRef = '',
      referenceNumber = '',
      note = '',
      notes = '',
      remarks = '',
      isForeclosure = false,
      interestRebate = 0,
      overduePenalty = 0,
      overduePaidAmount = 0,
      isOverdueOnly = false,
      targetEmiNumber = null
    } = req.body;

    let account = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) account = await FinanceAccount.findById(id);
    if (!account) account = await FinanceAccount.findOne({ financeId: id });
    if (!account) return res.status(404).json({ error: 'Finance account not found' });

    const result = await financialService.processEmiCollection({
      accountDoc: account,
      amountPaid: amount,
      paymentMode,
      penalty,
      transactionRef: transactionRef || referenceNumber || '',
      note: note || notes || remarks || '',
      paymentDate,
      isForeclosure: Boolean(isForeclosure),
      interestRebate: Number(interestRebate || 0),
      overduePenalty: Number(overduePenalty || 0),
      overduePaidAmount: Number(overduePaidAmount || 0),
      isOverdueOnly: Boolean(isOverdueOnly),
      targetEmiNumber: targetEmiNumber ? Number(targetEmiNumber) : null,
      fullEmiOnly: false,
      recordedBy: req.user?.name || 'Admin'
    });

    res.json({
      success: true,
      message: `Payment of ₹${amount} recorded successfully. Receipt #${result.receiptNo}`,
      data: result
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Undo the most recent EMI / Overdue payment transaction cleanly
exports.undoLastPayment = async (req, res) => {
  try {
    const { id } = req.params;
    let account = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) account = await FinanceAccount.findById(id);
    if (!account) account = await FinanceAccount.findOne({ financeId: id });
    if (!account) return res.status(404).json({ error: 'Finance account not found' });

    if (!Array.isArray(account.paymentHistory) || account.paymentHistory.length === 0) {
      return res.status(400).json({ error: 'No payment transactions found to undo.' });
    }

    const removed = account.paymentHistory.pop();
    if (removed?.receiptNo) {
      await Payment.deleteMany({ receiptNo: removed.receiptNo });
      const LedgerEntry = require('../models/LedgerEntry');
      await LedgerEntry.deleteMany({ referenceNo: { $in: [removed.receiptNo, `REB-${removed.receiptNo}`] } });
    }

    const schedule = Array.isArray(account.emiSchedule) ? account.emiSchedule : [];
    const matchedByReceipt = removed?.receiptNo
      ? schedule.filter(i => i.receiptNo === removed.receiptNo)
      : [];

    if (matchedByReceipt.length > 0) {
      matchedByReceipt.forEach((inst) => {
        inst.paidAmount = 0;
        inst.status = 'Pending';
        inst.paymentDate = null;
        inst.receiptNo = '';
      });
    } else if (removed?.targetEmiNumber && Number(removed?.overduePaidAmount || 0) > 0) {
      const targetInst = schedule.find(i => Number(i.emiNumber || i.installmentNo) === Number(removed.targetEmiNumber));
      if (targetInst) {
        targetInst.penaltyPaid = Math.max(0, Number(targetInst.penaltyPaid || 0) - Number(removed.overduePaidAmount || 0));
      }
    } else {
      const removedEmiPortion = Math.max(0, Number(removed?.amount || 0) - Number(removed?.overduePaidAmount || 0));
      let toReverse = removedEmiPortion;
      for (let i = schedule.length - 1; i >= 0 && toReverse > 0; i--) {
        const paid = Number(schedule[i].paidAmount || 0);
        if (paid > 0) {
          const deduct = Math.min(paid, toReverse);
          schedule[i].paidAmount = paid - deduct;
          toReverse -= deduct;
          if (schedule[i].paidAmount <= 0) {
            schedule[i].paidAmount = 0;
            schedule[i].status = 'Pending';
            schedule[i].paymentDate = null;
            schedule[i].receiptNo = '';
          } else {
            schedule[i].status = 'Partial';
          }
        }
      }
    }

    account.accountClosedStatus = 'Active';
    account.isAccountClosed = false;
    const lastRemaining = account.paymentHistory[account.paymentHistory.length - 1];
    account.emiPaymentDate = lastRemaining?.date || null;

    account.markModified('paymentHistory');
    account.markModified('emiSchedule');
    financialService.applyGracePenalty(account);
    await account.save();

    const enriched = await attachSalePricing(account);
    logActivity({
      action: 'DELETE',
      module: 'FINANCE',
      description: `Reversed last payment #${removed?.receiptNo || 'N/A'} (₹${Number(removed?.amount || 0).toLocaleString('en-IN')}) on Finance #${account.financeId} (${account.registrationNumber}).`,
      entityId: account.financeId,
      entityType: 'FinanceAccount',
      severity: 'WARNING',
      metadata: { removedReceiptNo: removed?.receiptNo, amount: removed?.amount },
      req
    });
    res.json({ success: true, account: enriched, removedReceiptNo: removed?.receiptNo || '' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Update seizure status or account state
exports.updateFinanceStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { vehicleSeizedStatus, accountClosedStatus, penalty, overdueCharges, remarks } = req.body;

    let account = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) account = await FinanceAccount.findById(id);
    if (!account) account = await FinanceAccount.findOne({ financeId: id });
    if (!account) return res.status(404).json({ error: 'Finance account not found' });

    if (vehicleSeizedStatus) account.vehicleSeizedStatus = vehicleSeizedStatus;
    if (accountClosedStatus) account.accountClosedStatus = accountClosedStatus;
    if (penalty !== undefined) account.penalty = Number(penalty);
    if (req.body.resetBounceCharges) {
      account.bounceChargesTotal = 0;
      account.overdueCharges = Number(account.autoOverdueInterest || 0);
    } else if (overdueCharges !== undefined) {
      account.overdueCharges = Number(overdueCharges);
      account.bounceChargesTotal = Math.max(0, Number(overdueCharges) - Number(account.autoOverdueInterest || 0));
    }
    if ([7, 15, 30].includes(Number(req.body.graceDays))) account.graceDays = Number(req.body.graceDays);
    if (req.body.lateFeePerMonth !== undefined) account.lateFeePerMonth = Math.max(0, Number(req.body.lateFeePerMonth));
    if (req.body.latePenalty !== undefined) account.latePenalty = Math.max(0, Number(req.body.latePenalty));
    if (req.body.addManualOverdue) {
      const mMonths = Math.max(1, Number(req.body.addManualOverdue.months || 1));
      const mAmount = Math.max(0, Number(req.body.addManualOverdue.amount || 0));
      const mReason = (req.body.addManualOverdue.reason || `${mMonths} Extra Month Overdue Interest (Post-Tenure)`).trim();
      if (mAmount > 0) {
        if (!Array.isArray(account.manualOverdueLog)) account.manualOverdueLog = [];
        account.manualOverdueLog.push({
          months: mMonths,
          amount: mAmount,
          addedDate: req.body.addManualOverdue.addedDate ? new Date(req.body.addManualOverdue.addedDate) : new Date(),
          reason: mReason
        });
        account.manualOverdueInterest = account.manualOverdueLog.reduce((s, item) => s + Number(item.amount || 0), 0);
      }
    }
    if (req.body.removeManualOverdueIndex !== undefined) {
      const rIdx = Number(req.body.removeManualOverdueIndex);
      if (Array.isArray(account.manualOverdueLog) && rIdx >= 0 && rIdx < account.manualOverdueLog.length) {
        account.manualOverdueLog.splice(rIdx, 1);
        account.manualOverdueInterest = account.manualOverdueLog.reduce((s, item) => s + Number(item.amount || 0), 0);
      }
    }
    if (req.body.installmentDateUpdate) {
      const { index, paymentDate } = req.body.installmentDateUpdate;
      const schedule = (account.emiSchedule && account.emiSchedule.length) ? account.emiSchedule : (account.installments || []);
      if (schedule[index] && paymentDate) {
        const updatedDateObj = /^\d{4}-\d{2}-\d{2}$/.test(String(paymentDate).trim())
          ? new Date(`${String(paymentDate).trim()}T12:00:00`)
          : new Date(paymentDate);
        schedule[index].paymentDate = updatedDateObj;
        if (Array.isArray(account.paymentHistory) && account.paymentHistory.length > 0) {
          const targetRec = schedule[index].receiptNo;
          let histEntry = targetRec ? account.paymentHistory.find(h => h.receiptNo === targetRec || h.paymentId === targetRec) : null;
          if (!histEntry && account.paymentHistory[index]) {
            histEntry = account.paymentHistory[index];
          } else if (!histEntry && account.paymentHistory.length === 1 && index === 0) {
            histEntry = account.paymentHistory[0];
          }
          if (histEntry) {
            histEntry.date = updatedDateObj;
          }
        }
        account.markModified('paymentHistory');
        account.markModified('emiSchedule');
      }
    }
    if (req.body.recalculateTerms || req.body.changeTenureMonths) {
      const terms = req.body.recalculateTerms || { tenureMonths: req.body.changeTenureMonths };
      await applyLoanTermsAndSchedule(account, terms);
    }
    if (remarks !== undefined) account.remarks = remarks;

    financialService.applyGracePenalty(account);
    await account.save();
    const enriched = await attachSalePricing(account);
    logActivity({
      action: 'UPDATE',
      module: 'FINANCE',
      description: `Updated Finance Plan #${account.financeId} (${account.customer || account.customerName} · ${account.registrationNumber}).`,
      entityId: account.financeId,
      entityType: 'FinanceAccount',
      severity: (req.body.recalculateTerms || req.body.addManualOverdue) ? 'WARNING' : 'INFO',
      metadata: req.body,
      req
    });
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Mark an EMI installment as Bounced with optional bounce penalty
exports.markInstallmentBounced = async (req, res) => {
  try {
    const { id } = req.params;
    const { installmentNo, bounceReason = 'Cheque Return / ECS Return' } = req.body;

    let account = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) account = await FinanceAccount.findById(id);
    if (!account) account = await FinanceAccount.findOne({ financeId: id });
    if (!account) return res.status(404).json({ error: 'Finance account not found' });

    const bounceCharge = req.body.bounceCharge === undefined || req.body.bounceCharge === ''
      ? Number(account.latePenalty ?? 500)
      : Number(req.body.bounceCharge);

    const num = Number(installmentNo);
    const schedule = (account.emiSchedule && account.emiSchedule.length) ? account.emiSchedule : (account.installments || []);
    const installment = schedule.find(i => Number(i.emiNumber || i.installmentNo) === num);

    if (!installment) {
      return res.status(404).json({ error: `Installment #${installmentNo} not found in schedule` });
    }

    installment.status = 'Bounced';
    installment.bounceDate = new Date();
    installment.bounceCharge = Number(bounceCharge || 0);
    installment.bounceReason = bounceReason || 'Cheque / ECS Mandate Return';

    if (Number(bounceCharge) > 0) {
      account.bounceChargesTotal = (account.bounceChargesTotal || 0) + Number(bounceCharge);
      account.overdueCharges = Number(account.bounceChargesTotal || 0) + Number(account.autoOverdueInterest || 0);
    }

    // Pre-save recalculates outstandingAmount
    await account.save();

    try {
      const { logActivity } = require('../services/activityLogger');
      logActivity({
        action: 'BOUNCED_EMI',
        entityType: 'FINANCE',
        entityId: account.financeId,
        details: `EMI #${num} marked as BOUNCED for ${account.registrationNumber}. Bounce penalty ₹${bounceCharge} added.`,
        performedBy: req.user?.name || 'Admin'
      });
    } catch (_) {}

    res.json({
      success: true,
      message: `EMI #${num} marked as Bounced. Penalty ₹${bounceCharge} added.`,
      data: account
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
