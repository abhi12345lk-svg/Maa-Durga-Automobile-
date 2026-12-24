const LoanRecord = require('../models/LoanRecord');
const Vehicle = require('../models/Vehicle');
const Payment = require('../models/Payment');
const LedgerEntry = require('../models/LedgerEntry');
const financialService = require('../services/financialService');
const { logActivity } = require('../services/activityLogger');

const generateLoanId = async (prefix = 'MDA-CASH') => {
  const count = await LoanRecord.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// Recompute Loan Terms & Schedule while preserving previously paid installments
const applyLoanTermsAndSchedule = async (loan, terms = {}) => {
  const newTenure = Math.max(1, Math.min(84, Number(terms.tenureMonths || terms.totalEMI || loan.totalEMI || 6)));
  const cashHandover = terms.loanAmount !== undefined
    ? Math.max(0, Number(terms.loanAmount))
    : Math.max(0, Number(loan.loanAmount || 0));

  const procPct = terms.processingFeePercent !== undefined
    ? Math.max(0, Number(terms.processingFeePercent))
    : Number(loan.processingFeePercent ?? 0);

  const procFee = (terms.processingFee !== undefined && terms.processingFee !== '')
    ? Math.max(0, Number(terms.processingFee))
    : Math.round(cashHandover * (procPct / 100));

  const netPrincipal = cashHandover + procFee;
  const mRate = terms.monthlyInterestRate !== undefined
    ? Math.max(0, Number(terms.monthlyInterestRate))
    : Number(loan.monthlyInterestRate ?? loan.interestRate ?? 2);

  const prevPaidDates = (loan.emiSchedule || []).map(i => i.paymentDate || null);
  const prevReceiptNos = (loan.emiSchedule || []).map(i => i.receiptNo || '');
  const prevPenaltyPaid = (loan.emiSchedule || []).map(i => Number(i.penaltyPaid || 0));

  const parsedFirst = terms.firstDueDate
    ? new Date(`${String(terms.firstDueDate).slice(0, 10)}T12:00:00`)
    : (loan.firstDueDate ? new Date(loan.firstDueDate) : null);
  const dueDay = (parsedFirst && !Number.isNaN(parsedFirst.getTime()))
    ? parsedFirst.getDate()
    : Number(loan.emiDueDate || (loan.loanDate ? new Date(loan.loanDate).getDate() : 10));

  const { totalPayable, emiAmount, monthlyInterestAmount, totalInterestAmount, schedule: freshSched } = financialService.generateEmiSchedule(
    netPrincipal,
    newTenure,
    mRate * 12,
    loan.loanDate || new Date(),
    dueDay,
    mRate,
    (parsedFirst && !Number.isNaN(parsedFirst.getTime())) ? parsedFirst : null
  );

  const prevSchedulePaid = (loan.emiSchedule || []).reduce((s, i) => s + Number(i.paidAmount || 0), 0);
  let remainingPaid = prevSchedulePaid > 0 ? prevSchedulePaid : Math.min(Number(loan.totalPaid || 0), totalPayable);

  freshSched.forEach((inst, idx) => {
    if (prevPenaltyPaid[idx]) inst.penaltyPaid = prevPenaltyPaid[idx];
    if (remainingPaid <= 0) return;
    const allocate = Math.min(inst.amount, remainingPaid);
    inst.paidAmount = allocate;
    inst.status = allocate >= inst.amount ? 'Paid' : 'Partial';
    inst.paymentDate = prevPaidDates[idx] || loan.emiPaymentDate || new Date();
    inst.receiptNo = prevReceiptNos[idx] || loan.paymentHistory?.[idx]?.receiptNo || '';
    remainingPaid -= allocate;
  });

  loan.loanAmount = cashHandover;
  loan.processingFeePercent = procPct;
  loan.processingFee = procFee;
  loan.financeAmount = netPrincipal;
  loan.monthlyInterestRate = mRate;
  loan.interestRate = mRate;
  loan.totalEMI = newTenure;
  if (parsedFirst && !Number.isNaN(parsedFirst.getTime())) {
    loan.firstDueDate = parsedFirst;
    loan.emiDueDate = dueDay;
  }
  loan.emiAmount = emiAmount;
  loan.monthlyInterestAmount = monthlyInterestAmount;
  loan.totalInterestAmount = totalInterestAmount;
  loan.totalPayable = totalPayable;
  loan.emiSchedule = freshSched;
  loan.penalty = 0;
  loan.latePenalty = 0;
  loan.formulaConfigured = true;
};

// Migrate legacy loans (30d grace / 500 bounce) to 7d grace + 200/mo late fee + clean formula
const ensureLoanUpgraded = async (loans) => {
  for (const loan of loans || []) {
    if (!loan || loan.accountClosedStatus === 'Closed' || loan.accountClosedStatus === 'Settled') continue;
    let needsSave = false;
    if (!loan.formulaConfigured) {
      await applyLoanTermsAndSchedule(loan, {
        loanAmount: Number(loan.loanAmount || 0),
        processingFeePercent: Number(loan.processingFeePercent ?? 0),
        monthlyInterestRate: Number(loan.monthlyInterestRate ?? loan.interestRate ?? 2),
        tenureMonths: Number(loan.totalEMI || 6)
      });
      needsSave = true;
    }
    if (!loan.gracePolicyMigrated) {
      loan.graceDays = 7;
      loan.lateFeePerMonth = Number(loan.lateFeePerMonth ?? 200);
      loan.latePenalty = 0;
      loan.penalty = 0;
      loan.gracePolicyMigrated = true;
      needsSave = true;
    }
    if (needsSave) {
      financialService.applyGracePenalty(loan);
      await loan.save();
    }
  }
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
        { customerPhone: new RegExp(q, 'i') },
        { emiSource: new RegExp(q, 'i') }
      ];
    }

    const total = await LoanRecord.countDocuments(filter);
    const loans = await LoanRecord.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    await ensureLoanUpgraded(loans);
    await financialService.sweepGracePenalties(loans);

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

    await ensureLoanUpgraded([loan]);
    await financialService.sweepGracePenalties([loan]);
    res.json(loan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create a new Refinance or Cash Loan (Exact Module 2 Formula adapted for Cash in Hand + RC Vault)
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
      disbursementMode = 'Cash in Hand',
      loanAmount,
      processingFeePercent = 0,
      processingFee,
      monthlyInterestRate,
      interestRate = 2,
      totalEMI = 6,
      firstDueDate,
      emiDueDate = 10,
      emiSource = 'Maa Durga Cash Finance Desk',
      documentsHeld = 'Original RC Smart Card, Signed Form 29/30, 2 Blank Cheques',
      graceDays = 7,
      lateFeePerMonth = 200,
      remarks
    } = req.body;

    const regNo = (registrationNumber || '').trim().toUpperCase();
    const custName = (customer || req.body.customerName || '').trim();
    const lAmount = Math.max(0, Number(loanAmount || 0));
    const procPct = Number(processingFeePercent ?? 0);
    const procFee = (processingFee !== undefined && processingFee !== '')
      ? Math.max(0, Number(processingFee))
      : Math.round(lAmount * (procPct / 100));
    const netPrincipal = lAmount + procFee;
    const mRate = monthlyInterestRate !== undefined && monthlyInterestRate !== ''
      ? Number(monthlyInterestRate)
      : Number(interestRate ?? 2);
    const tenure = Math.max(1, Number(totalEMI || 6));

    const firstDueObj = firstDueDate ? new Date(`${String(firstDueDate).slice(0, 10)}T12:00:00`) : null;
    const hasFirstDue = firstDueObj && !Number.isNaN(firstDueObj.getTime());
    const dueDay = hasFirstDue ? firstDueObj.getDate() : Number(emiDueDate || 10);
    const chosenGrace = [7, 15, 30].includes(Number(graceDays)) ? Number(graceDays) : 7;

    if (!regNo || !custName || !lAmount) {
      return res.status(400).json({ error: 'Registration Number, Customer Name, and Cash Loan Amount are required' });
    }

    const loanDateObj = loanDate ? new Date(`${String(loanDate).slice(0, 10)}T12:00:00`) : new Date();
    const { totalPayable, emiAmount, monthlyInterestAmount, totalInterestAmount, schedule } = financialService.generateEmiSchedule(
      netPrincipal,
      tenure,
      mRate * 12,
      loanDateObj,
      dueDay,
      mRate,
      hasFirstDue ? firstDueObj : null
    );

    const v = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicleId }
      ]
    });

    const prefix = loanType === 'Refinance' ? 'MDA-REFIN' : 'MDA-CASH';
    const loanId = await generateLoanId(prefix);

    const resolvedCid = await financialService.resolveCustomerId({
      customerId,
      customerName: custName,
      customerPhone: customerPhone || ''
    });

    const loan = await LoanRecord.create({
      loanId,
      loanType,
      vehicleId: v?.vehicleId || vehicleId || '',
      registrationNumber: regNo,
      vehicleName: v ? `${v.make} ${v.model}` : (vehicleName || ''),
      customer: custName,
      customerName: custName,
      customerId: resolvedCid || customerId || '',
      customerPhone: customerPhone || '',
      loanDate: loanDateObj,
      disbursementMode,
      loanAmount: lAmount,
      processingFeePercent: procPct,
      processingFee: procFee,
      financeAmount: netPrincipal,
      monthlyInterestRate: mRate,
      monthlyInterestAmount,
      totalInterestAmount,
      interestRate: mRate,
      formulaConfigured: true,
      gracePolicyMigrated: true,
      totalEMI: tenure,
      firstDueDate: hasFirstDue ? firstDueObj : (schedule[0]?.dueDate || null),
      emiDueDate: dueDay,
      emiAmount,
      emiSource,
      graceDays: chosenGrace,
      lateFeePerMonth: Math.max(0, Number(lateFeePerMonth ?? 200)),
      latePenalty: 0,
      totalPayable,
      totalPaid: 0,
      penalty: 0,
      overdueCharges: 0,
      outstandingAmount: totalPayable,
      accountClosedStatus: 'Active',
      isAccountClosed: false,
      vehicleSeizedStatus: 'Normal',
      documentsHeld,
      emiSchedule: schedule,
      paymentHistory: [],
      remarks: remarks || '',
      linkedVehicleId: v?._id
    });
    await financialService.sweepGracePenalties([loan]);

    // Debit customer ledger for full loan payable (Cash in hand + Proc Fee + Interest)
    if (resolvedCid) {
      await financialService.recordLedgerTransaction({
        customerId: resolvedCid,
        customerName: custName,
        customerPhone: customerPhone || '',
        transactionType: 'DEBIT',
        category: 'LOAN_ADVANCE',
        amount: totalPayable,
        referenceNo: loanId,
        vehicleId: loan.vehicleId,
        vehicleRegNo: regNo,
        date: loanDateObj,
        paymentMode: disbursementMode === 'Cash in Hand' ? 'Cash' : disbursementMode,
        notes: `${loanType} Disbursed (${loanId}) · Cash ₹${lAmount.toLocaleString('en-IN')}${procFee > 0 ? ` + Proc Fee ₹${procFee.toLocaleString('en-IN')}` : ''} + ${tenure} Mo Interest ₹${totalInterestAmount.toLocaleString('en-IN')}`
      });
    }

    // Record Cash in Hand / Bank Outflow in Showroom Cashbook (Module 5)
    try {
      await Payment.create({
        paymentId: `PAY-${loanId}`,
        receiptNo: loanId,
        direction: 'OUT',
        paymentType: 'Payment Out',
        category: 'LOAN_EMI',
        amount: lAmount,
        paymentMode: disbursementMode === 'Cash in Hand' ? 'Cash' : disbursementMode,
        partyId: resolvedCid || '',
        partyName: custName,
        partyType: 'Customer',
        vehicleId: loan.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: loan.vehicleName || '',
        referenceId: loanId,
        paymentDate: loanDateObj,
        status: 'Cleared',
        notes: `${loanType} (${disbursementMode}) given in hand to ${custName} for ${regNo}`,
        recordedBy: req.user?.name || 'Admin'
      });
    } catch (payErr) {
      console.warn('Cashbook loan outflow post warning:', payErr.message);
    }

    logActivity({
      action: 'CREATE',
      module: 'LOANS',
      description: `Disbursed ${loanType} #${loanId} (${disbursementMode}) of ₹${lAmount.toLocaleString('en-IN')} to ${custName} for ${regNo} (${tenure} EMIs @ ₹${emiAmount}/mo).`,
      entityId: loanId,
      entityType: 'LoanRecord',
      severity: 'SUCCESS',
      metadata: { loanAmount: lAmount, processingFee: procFee, totalPayable, emiAmount, tenure, disbursementMode },
      req
    });

    res.status(201).json({
      success: true,
      data: loan
    });
  } catch (err) {
    console.error('Create loan error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Collect full EMI payment / Late Fee / Early Closure on Refinance or Cash Loan
exports.collectLoanEmi = async (req, res) => {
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

    let loan = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) loan = await LoanRecord.findById(id);
    if (!loan) loan = await LoanRecord.findOne({ loanId: id });
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });

    const result = await financialService.processEmiCollection({
      accountDoc: loan,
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

    if (Number(loan.outstandingAmount || 0) > 0) {
      return res.status(400).json({
        error: `Cannot release documents. Outstanding balance of ₹${Number(loan.outstandingAmount).toLocaleString('en-IN')} is still pending!`
      });
    }

    loan.accountClosedStatus = 'Closed';
    loan.isAccountClosed = true;
    loan.releaseDate = new Date();
    loan.releaseNotes = releaseNotes || 'Original RC Smart Card and Form 29/30 returned to customer after full clearance';
    await loan.save();

    logActivity({
      action: 'STATUS_CHANGE',
      module: 'LOANS',
      description: `Released RC Vault documents & closed loan #${loan.loanId} for ${loan.customer} (${loan.registrationNumber}).`,
      entityId: loan.loanId,
      entityType: 'LoanRecord',
      severity: 'SUCCESS',
      metadata: { releaseNotes: loan.releaseNotes },
      req
    });

    res.json({
      success: true,
      message: 'Loan closed and RC vault documents released.',
      data: loan
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Update Loan terms, policy, schedule paid date, or manual overdue interest
exports.updateLoan = async (req, res) => {
  try {
    const { id } = req.params;
    let loan = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) loan = await LoanRecord.findById(id);
    if (!loan) loan = await LoanRecord.findOne({ loanId: id });
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });

    const simpleFields = [
      'vehicleSeizedStatus', 'seizureRemarks', 'accountClosedStatus',
      'remarks', 'releaseNotes', 'documentsHeld', 'disbursementMode'
    ];
    simpleFields.forEach(f => {
      if (req.body[f] !== undefined) loan[f] = req.body[f];
    });

    if ([7, 15, 30].includes(Number(req.body.graceDays))) loan.graceDays = Number(req.body.graceDays);
    if (req.body.lateFeePerMonth !== undefined) loan.lateFeePerMonth = Math.max(0, Number(req.body.lateFeePerMonth));

    if (req.body.addManualOverdue) {
      const mMonths = Math.max(1, Number(req.body.addManualOverdue.months || 1));
      const mAmount = Math.max(0, Number(req.body.addManualOverdue.amount || 0));
      const mReason = (req.body.addManualOverdue.reason || `${mMonths} Extra Month Overdue Interest (Post-Tenure)`).trim();
      if (mAmount > 0) {
        if (!Array.isArray(loan.manualOverdueLog)) loan.manualOverdueLog = [];
        loan.manualOverdueLog.push({
          months: mMonths,
          amount: mAmount,
          addedDate: req.body.addManualOverdue.addedDate ? new Date(req.body.addManualOverdue.addedDate) : new Date(),
          reason: mReason
        });
        loan.manualOverdueInterest = loan.manualOverdueLog.reduce((s, item) => s + Number(item.amount || 0), 0);
      }
    }

    if (req.body.removeManualOverdueIndex !== undefined) {
      const rIdx = Number(req.body.removeManualOverdueIndex);
      if (Array.isArray(loan.manualOverdueLog) && rIdx >= 0 && rIdx < loan.manualOverdueLog.length) {
        loan.manualOverdueLog.splice(rIdx, 1);
        loan.manualOverdueInterest = loan.manualOverdueLog.reduce((s, item) => s + Number(item.amount || 0), 0);
      }
    }

    if (req.body.installmentDateUpdate) {
      const { index, paymentDate } = req.body.installmentDateUpdate;
      const schedule = loan.emiSchedule || [];
      if (schedule[index] && paymentDate) {
        const updatedDateObj = /^\d{4}-\d{2}-\d{2}$/.test(String(paymentDate).trim())
          ? new Date(`${String(paymentDate).trim()}T12:00:00`)
          : new Date(paymentDate);
        schedule[index].paymentDate = updatedDateObj;
        if (Array.isArray(loan.paymentHistory) && loan.paymentHistory.length > 0) {
          const targetRec = schedule[index].receiptNo;
          let histEntry = targetRec ? loan.paymentHistory.find(h => h.receiptNo === targetRec || h.paymentId === targetRec) : null;
          if (!histEntry && loan.paymentHistory[index]) histEntry = loan.paymentHistory[index];
          if (histEntry) histEntry.date = updatedDateObj;
        }
        loan.markModified('paymentHistory');
        loan.markModified('emiSchedule');
      }
    }

    if (req.body.recalculateTerms || req.body.changeTenureMonths) {
      const terms = req.body.recalculateTerms || { tenureMonths: req.body.changeTenureMonths };
      await applyLoanTermsAndSchedule(loan, terms);
    }

    financialService.applyGracePenalty(loan);
    await loan.save();

    logActivity({
      action: 'UPDATE',
      module: 'LOANS',
      description: `Updated loan #${loan.loanId} (${loan.customer} · ${loan.registrationNumber}).`,
      entityId: loan.loanId,
      entityType: 'LoanRecord',
      severity: req.body.recalculateTerms ? 'WARNING' : 'INFO',
      metadata: req.body,
      req
    });

    res.json(loan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete a loan record (e.g. cleanup duplicate or mistyped loan)
exports.deleteLoan = async (req, res) => {
  try {
    const { id } = req.params;
    let loan = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) loan = await LoanRecord.findById(id);
    if (!loan) loan = await LoanRecord.findOne({ loanId: id });
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });

    const receiptNos = (loan.paymentHistory || []).map(p => p.receiptNo).filter(Boolean);
    await Promise.all([
      LoanRecord.deleteOne({ _id: loan._id }),
      Payment.deleteMany({ referenceId: loan.loanId }),
      LedgerEntry.deleteMany({
        $or: [
          { referenceNo: { $regex: `^${loan.loanId}` } },
          ...(receiptNos.length ? [{ referenceNo: { $in: receiptNos } }] : [])
        ]
      })
    ]);

    logActivity({
      action: 'DELETE',
      module: 'LOANS',
      description: `Deleted loan record #${loan.loanId} for ${loan.customer} (${loan.registrationNumber}, ₹${Number(loan.loanAmount || 0).toLocaleString('en-IN')}).`,
      entityId: loan.loanId,
      entityType: 'LoanRecord',
      severity: 'CRITICAL',
      req
    });

    res.json({ success: true, message: `Loan ${loan.loanId} deleted.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
