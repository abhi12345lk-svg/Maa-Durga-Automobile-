const LoanRecord = require('../models/LoanRecord');
const Vehicle = require('../models/Vehicle');
const Customer = require('../models/Customer');
const financialService = require('../services/financialService');

const generateLoanId = async (prefix = 'MDA-LN') => {
  const count = await LoanRecord.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get all loans (Refinance & Cash Loans)
exports.getLoans = async (req, res) => {
  try {
    const { loanType, status, search, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (loanType) filter.loanType = loanType;
    if (status) filter.accountClosedStatus = status;

    if (search) {
      const q = search.trim();
      filter.$or = [
        { loanId: new RegExp(q, 'i') },
        { registrationNumber: new RegExp(q, 'i') },
        { customer: new RegExp(q, 'i') },
        { customerName: new RegExp(q, 'i') },
        { emiSource: new RegExp(q, 'i') }
      ];
    }

    const total = await LoanRecord.countDocuments(filter);
    const loans = await LoanRecord.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    await financialService.sweepGracePenalties(loans);

    // Stats
    const activeCount = await LoanRecord.countDocuments({ accountClosedStatus: 'Active' });
    const refinanceCount = await LoanRecord.countDocuments({ loanType: 'Refinance', accountClosedStatus: 'Active' });
    const cashLoanCount = await LoanRecord.countDocuments({ loanType: 'Cash Loan', accountClosedStatus: 'Active' });

    let totalPrincipal = 0;
    let totalOutstanding = 0;
    loans.forEach(l => {
      totalPrincipal += Number(l.loanAmount || 0);
      totalOutstanding += Number(l.outstandingAmount || 0);
    });

    res.json({
      data: loans,
      total,
      stats: {
        activeCount,
        refinanceCount,
        cashLoanCount,
        totalPrincipal,
        totalOutstanding
      },
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get single loan by ID
exports.getLoanById = async (req, res) => {
  try {
    const { id } = req.params;
    let loan = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) loan = await LoanRecord.findById(id);
    if (!loan) loan = await LoanRecord.findOne({ loanId: id });
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });
    await financialService.sweepGracePenalties([loan]);
    res.json(loan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create a new Refinance or Cash Loan
exports.createLoan = async (req, res) => {
  try {
    const {
      loanType = 'Cash Loan',
      registrationNumber,
      vehicleId,
      vehicleName,
      customer,
      customerId,
      customerPhone,
      loanDate,
      loanAmount,
      interestRate = 2, // Monthly % for cash/refinance
      totalEMI = 6,
      emiDueDate = 10,
      emiSource = 'Showroom Cash Finance Desk',
      documentsHeld = 'Original RC Smart Card, Signed Form 29/30',
      graceDays = 30,
      latePenalty = 500,
      remarks
    } = req.body;

    const regNo = (registrationNumber || '').trim().toUpperCase();
    const custName = (customer || req.body.customerName || '').trim();
    const lAmount = Number(loanAmount || 0);
    const tenure = Number(totalEMI || 6);
    const chosenGrace = [30, 50, 90].includes(Number(graceDays)) ? Number(graceDays) : 30;

    if (!regNo || !custName || !lAmount) {
      return res.status(400).json({ error: 'Registration Number, Customer Name, and Loan Amount are required' });
    }

    // Rate calculation: annual equivalent = monthlyRate * 12
    const annualRate = Number(interestRate) * 12;
    const { totalPayable, emiAmount, schedule } = financialService.generateEmiSchedule(
      lAmount,
      tenure,
      annualRate,
      loanDate ? new Date(loanDate) : new Date(),
      emiDueDate
    );

    const v = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicleId }
      ]
    });

    const prefix = loanType === 'Refinance' ? 'MDA-REFIN' : 'MDA-CASH';
    const loanId = await generateLoanId(prefix);

    const loan = await LoanRecord.create({
      loanId,
      loanType,
      vehicleId: v?.vehicleId || vehicleId || '',
      registrationNumber: regNo,
      vehicleName: v ? `${v.make} ${v.model}` : (vehicleName || ''),
      customer: custName,
      customerName: custName,
      customerId: customerId || '',
      customerPhone: customerPhone || '',
      loanDate: loanDate ? new Date(loanDate) : new Date(),
      loanAmount: lAmount,
      interestRate: Number(interestRate),
      totalEMI: tenure,
      emiDueDate: Number(emiDueDate || 10),
      emiAmount,
      emiSource,
      graceDays: chosenGrace,
      latePenalty: Math.max(0, Number(latePenalty ?? 500)),
      totalPayable,
      totalPaid: 0,
      penalty: 0,
      overdueCharges: 0,
      outstandingAmount: totalPayable,
      accountClosedStatus: 'Active',
      vehicleSeizedStatus: 'Normal',
      documentsHeld,
      emiSchedule: schedule,
      paymentHistory: [],
      remarks: remarks || '',
      linkedVehicleId: v?._id
    });
    await financialService.sweepGracePenalties([loan]);

    // Debit customer ledger
    if (customerId) {
      await financialService.recordLedgerTransaction({
        customerId,
        customerName: custName,
        customerPhone: customerPhone || '',
        transactionType: 'DEBIT',
        category: 'LOAN_ADVANCE',
        amount: totalPayable,
        referenceNo: loanId,
        vehicleId: loan.vehicleId,
        vehicleRegNo: regNo,
        notes: `${loanType} Sanctioned against RC Pledge (${tenure} EMIs @ ₹${emiAmount}/mo)`
      });
    }

    res.status(201).json({
      success: true,
      data: loan
    });
  } catch (err) {
    console.error('Create loan error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Collect EMI / payment on Refinance or Cash Loan
exports.collectLoanEmi = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, paymentMode = 'Cash', penalty = 0, transactionRef = '', note = '' } = req.body;

    let loan = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) loan = await LoanRecord.findById(id);
    if (!loan) loan = await LoanRecord.findOne({ loanId: id });
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });

    const result = await financialService.processEmiCollection({
      accountDoc: loan,
      amountPaid: amount,
      paymentMode,
      penalty,
      transactionRef,
      note,
      recordedBy: req.user?.name || 'Admin'
    });

    res.json({
      success: true,
      message: `${loan.loanType} payment of ₹${amount} recorded. Receipt #${result.receiptNo}`,
      data: result
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Close loan and release held RC documents
exports.releaseLoanDocuments = async (req, res) => {
  try {
    const { id } = req.params;
    const { releaseNotes } = req.body || {};

    let loan = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) loan = await LoanRecord.findById(id);
    if (!loan) loan = await LoanRecord.findOne({ loanId: id });
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });

    if (loan.outstandingAmount > 0) {
      return res.status(400).json({
        error: `Cannot release documents. Outstanding balance of ₹${loan.outstandingAmount} is still pending!`
      });
    }

    loan.accountClosedStatus = 'Closed';
    loan.releaseDate = new Date();
    loan.releaseNotes = releaseNotes || 'RC Smart Card and Form 29/30 returned to customer after full clearance';
    await loan.save();

    res.json({
      success: true,
      message: 'Loan successfully closed and RC documents marked as released.',
      data: loan
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Mark a Loan EMI installment as Bounced with optional bounce penalty
exports.markInstallmentBounced = async (req, res) => {
  try {
    const { id } = req.params;
    const { installmentNo, bounceReason = 'Cheque Return / Cash Loan Default' } = req.body;

    let loan = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) loan = await LoanRecord.findById(id);
    if (!loan) loan = await LoanRecord.findOne({ loanId: id });
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });

    const bounceCharge = req.body.bounceCharge === undefined || req.body.bounceCharge === ''
      ? Number(loan.latePenalty ?? 500)
      : Number(req.body.bounceCharge);

    const num = Number(installmentNo);
    const schedule = (loan.emiSchedule && loan.emiSchedule.length) ? loan.emiSchedule : (loan.installments || []);
    const installment = schedule.find(i => Number(i.emiNumber || i.installmentNo) === num);

    if (!installment) {
      return res.status(404).json({ error: `Installment #${installmentNo} not found in schedule` });
    }

    installment.status = 'Bounced';
    installment.bounceDate = new Date();
    installment.bounceCharge = Number(bounceCharge || 0);
    installment.bounceReason = bounceReason || 'Cheque / Cash Loan Default';

    if (Number(bounceCharge) > 0) {
      loan.overdueCharges = (loan.overdueCharges || 0) + Number(bounceCharge);
    }

    await loan.save();

    try {
      const { logActivity } = require('../services/activityLogger');
      logActivity({
        action: 'BOUNCED_LOAN_EMI',
        entityType: 'LOAN',
        entityId: loan.loanId,
        details: `${loan.loanType} EMI #${num} marked as BOUNCED for ${loan.registrationNumber}. Penalty ₹${bounceCharge} added.`,
        performedBy: req.user?.name || 'Admin'
      });
    } catch (_) {}

    res.json({
      success: true,
      message: `EMI #${num} marked as Bounced. Penalty ₹${bounceCharge} added.`,
      data: loan
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Update Loan record status or vehicle seizure state
exports.updateLoan = async (req, res) => {
  try {
    const { id } = req.params;
    let loan = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) loan = await LoanRecord.findById(id);
    if (!loan) loan = await LoanRecord.findOne({ loanId: id });
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });

    const fields = [
      'vehicleSeizedStatus', 'seizureRemarks', 'accountClosedStatus', 'overdueCharges',
      'graceDays', 'latePenalty', 'remarks', 'releaseNotes', 'collateral'
    ];
    fields.forEach(f => {
      if (req.body[f] !== undefined) loan[f] = req.body[f];
    });
    if (req.body.graceDays !== undefined && ![30, 50, 90].includes(Number(loan.graceDays))) {
      loan.graceDays = 30;
    }
    if (req.body.latePenalty !== undefined) loan.latePenalty = Math.max(0, Number(loan.latePenalty));

    financialService.applyGracePenalty(loan);
    await loan.save();
    res.json(loan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
