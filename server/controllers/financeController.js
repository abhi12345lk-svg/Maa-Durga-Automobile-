const FinanceAccount = require('../models/FinanceAccount');
const Vehicle = require('../models/Vehicle');
const Customer = require('../models/Customer');
const financialService = require('../services/financialService');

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

    res.json({
      data: accounts,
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
    await financialService.sweepGracePenalties([account]);
    res.json(account);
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
      financeAmount,
      interestRate = 12,
      totalEMI = 12,
      emiDueDate = 5,
      emiSource = 'HDFC Bank Auto Finance',
      graceDays = 30,
      latePenalty = 500,
      remarks
    } = req.body;

    const regNo = (registrationNumber || '').trim().toUpperCase();
    const custName = (customer || req.body.customerName || '').trim();
    const fAmount = Number(financeAmount || 0);
    const tenure = Number(req.body.totalTenureMonths || totalEMI || 12);
    const dueFromFirst = req.body.firstDueDate ? new Date(req.body.firstDueDate).getDate() : NaN;
    const dueDay = Number.isFinite(dueFromFirst) && dueFromFirst > 0 ? dueFromFirst : Number(emiDueDate || 5);
    const chosenGrace = [30, 50, 90].includes(Number(graceDays)) ? Number(graceDays) : 30;

    if (!regNo || !custName || !fAmount) {
      return res.status(400).json({ error: 'Registration Number, Customer Name, and Finance Amount are required' });
    }

    // Generate schedule
    const { totalPayable, emiAmount, schedule } = financialService.generateEmiSchedule(
      fAmount,
      tenure,
      interestRate,
      financeDate ? new Date(financeDate) : new Date(),
      dueDay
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
      financeAmount: fAmount,
      interestRate: Number(interestRate),
      totalEMI: tenure,
      emiDueDate: dueDay,
      emiAmount,
      emiSource: req.body.financeProvider || emiSource,
      graceDays: chosenGrace,
      latePenalty: Math.max(0, Number(latePenalty ?? 500)),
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
    await financialService.sweepGracePenalties([account]);

    // Record Debit in Customer Ledger if customer ID exists
    if (customerId) {
      await financialService.recordLedgerTransaction({
        customerId,
        customerName: custName,
        customerPhone: customerPhone || '',
        transactionType: 'DEBIT',
        category: 'FINANCE_DISBURSEMENT',
        amount: totalPayable,
        referenceNo: financeId,
        vehicleId: account.vehicleId,
        vehicleRegNo: regNo,
        notes: `Vehicle Finance Sanctioned (${tenure} EMIs @ ₹${emiAmount}/mo)`
      });
    }

    res.status(201).json({
      success: true,
      data: account
    });
  } catch (err) {
    console.error('Create finance account error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Collect EMI payment (supports partial payments)
exports.collectEmi = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, paymentMode = 'Cash', penalty = 0, transactionRef = '', note = '' } = req.body;

    let account = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) account = await FinanceAccount.findById(id);
    if (!account) account = await FinanceAccount.findOne({ financeId: id });
    if (!account) return res.status(404).json({ error: 'Finance account not found' });

    const result = await financialService.processEmiCollection({
      accountDoc: account,
      amountPaid: amount,
      paymentMode,
      penalty,
      transactionRef,
      note,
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
    if (overdueCharges !== undefined) account.overdueCharges = Number(overdueCharges);
    if ([30, 50, 90].includes(Number(req.body.graceDays))) account.graceDays = Number(req.body.graceDays);
    if (req.body.latePenalty !== undefined) account.latePenalty = Math.max(0, Number(req.body.latePenalty));
    if (remarks !== undefined) account.remarks = remarks;

    financialService.applyGracePenalty(account);
    await account.save();
    res.json(account);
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
      account.overdueCharges = (account.overdueCharges || 0) + Number(bounceCharge);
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
