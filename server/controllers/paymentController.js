const Payment = require('../models/Payment');
const Expense = require('../models/Expense');
const LedgerEntry = require('../models/LedgerEntry');
const VehicleSale = require('../models/VehicleSale');
const financialService = require('../services/financialService');
const { logActivity } = require('../services/activityLogger');

const generatePaymentId = async (prefix = 'MDA-REC') => {
  const count = await Payment.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

const parseNoonDate = (d) => {
  if (!d) return new Date();
  const s = String(d).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(`${s}T12:00:00`);
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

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

const classifyModeBucket = (paymentMode) => {
  const mode = (paymentMode || '').toLowerCase();
  if (mode.includes('cash')) return 'cash';
  if (mode.includes('upi')) return 'upi';
  return 'bank';
};

// @desc Get centralized cashbook / payments list with mode-wise net balances & running balance
exports.getPayments = async (req, res) => {
  try {
    const {
      direction,
      category,
      paymentMode,
      search,
      fromDate,
      toDate,
      page = 1,
      limit = 500
    } = req.query;

    // Fetch all chronologically to compute exact Running Cashbook Balance + Mode-wise Net Balances
    const allChronological = await Payment.find({}).sort({ paymentDate: 1, createdAt: 1, _id: 1 }).lean();

    let totalIn = 0;
    let totalOut = 0;
    const modeStats = {
      cash: { in: 0, out: 0, net: 0 },
      bank: { in: 0, out: 0, net: 0 },
      upi: { in: 0, out: 0, net: 0 }
    };
    const expenseCategoryMap = new Map();

    const startD = parseStartDate(fromDate);
    const endD = parseEndDate(toDate);
    let openingBalance = 0;
    let periodIn = 0;
    let periodOut = 0;

    let running = 0;
    const enriched = [];

    for (const p of allChronological) {
      const amt = Number(p.amount || 0);
      const isIn = p.direction === 'IN';
      const bucket = classifyModeBucket(p.paymentMode);

      if (isIn) {
        totalIn += amt;
        modeStats[bucket].in += amt;
        running += amt;
      } else {
        totalOut += amt;
        modeStats[bucket].out += amt;
        running -= amt;

        const cat = p.category || 'OTHER';
        const prevCat = expenseCategoryMap.get(cat) || { category: cat, total: 0, count: 0 };
        prevCat.total += amt;
        prevCat.count += 1;
        expenseCategoryMap.set(cat, prevCat);
      }

      modeStats[bucket].net = modeStats[bucket].in - modeStats[bucket].out;

      const entryTime = new Date(p.paymentDate || p.createdAt).getTime();
      if (startD && entryTime < startD.getTime()) {
        openingBalance += isIn ? amt : -amt;
      }

      enriched.push({
        ...p,
        runningBalance: running
      });
    }

    // Apply requested UI filters (newest first for display)
    const searchQ = (search || '').trim().toLowerCase();
    const filtered = enriched.filter((p) => {
      if (direction && direction !== 'ALL' && p.direction !== direction) return false;
      if (category && category !== 'ALL' && p.category !== category) return false;

      if (paymentMode && paymentMode !== 'ALL') {
        const wanted = paymentMode.toLowerCase();
        const actual = (p.paymentMode || '').toLowerCase();
        if (wanted === 'bank' || wanted === 'bank transfer') {
          if (!actual.includes('bank') && !actual.includes('transfer')) return false;
        } else if (!actual.includes(wanted)) {
          return false;
        }
      }

      const t = new Date(p.paymentDate || p.createdAt).getTime();
      if (startD && t < startD.getTime()) return false;
      if (endD && t > endD.getTime()) return false;

      if (searchQ) {
        const hit =
          (p.paymentId || '').toLowerCase().includes(searchQ) ||
          (p.receiptNo || '').toLowerCase().includes(searchQ) ||
          (p.partyName || '').toLowerCase().includes(searchQ) ||
          (p.partyPhone || '').toLowerCase().includes(searchQ) ||
          (p.vehicleRegNo || '').toLowerCase().includes(searchQ) ||
          (p.transactionRef || '').toLowerCase().includes(searchQ) ||
          (p.notes || '').toLowerCase().includes(searchQ);
        if (!hit) return false;
      }

      return true;
    });

    filtered.forEach((p) => {
      const amt = Number(p.amount || 0);
      if (p.direction === 'IN') periodIn += amt;
      else periodOut += amt;
    });

    // Sort newest-first for register view
    const sortedDesc = [...filtered].reverse();
    const total = sortedDesc.length;
    const startIdx = (Math.max(1, Number(page)) - 1) * Number(limit);
    const paginated = sortedDesc.slice(startIdx, startIdx + Number(limit));

    res.json({
      data: paginated,
      total,
      cashbookSummary: {
        totalMoneyIn: totalIn,
        totalMoneyOut: totalOut,
        netCashbookBalance: totalIn - totalOut,
        openingBalance,
        periodIn,
        periodOut,
        periodClosingBalance: openingBalance + periodIn - periodOut,
        breakdownIn: {
          cash: modeStats.cash.in,
          bank: modeStats.bank.in,
          upi: modeStats.upi.in
        },
        modeBalances: modeStats
      },
      expenseCategories: Array.from(expenseCategoryMap.values()).sort((a, b) => b.total - a.total),
      page: Number(page),
      pages: Math.max(1, Math.ceil(total / Number(limit)))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get single payment / receipt voucher
exports.getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;
    let payment = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) payment = await Payment.findById(id);
    if (!payment) payment = await Payment.findOne({ paymentId: id });
    if (!payment) payment = await Payment.findOne({ receiptNo: id });
    if (!payment) return res.status(404).json({ error: 'Payment receipt not found' });
    res.json(payment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create centralized payment entry (In Receipt or Out Voucher)
exports.createPayment = async (req, res) => {
  try {
    const {
      direction = 'IN',
      paymentType,
      category = 'VEHICLE_SALE',
      amount,
      paymentMode = 'Cash',
      partyId = '',
      partyName,
      partyPhone = '',
      partyType = 'Customer',
      vehicleId = '',
      vehicleRegNo = '',
      vehicleName = '',
      referenceId = '',
      transactionRef = '',
      paymentDate,
      notes = ''
    } = req.body;

    const amt = Number(amount);
    if (!amt || amt <= 0 || !partyName) {
      return res.status(400).json({ error: 'Valid positive amount and Party Name are required' });
    }

    const prefix = direction === 'IN' ? 'MDA-REC' : 'MDA-VOUCH';
    const paymentId = await generatePaymentId(prefix);
    const payDateObj = parseNoonDate(paymentDate);
    const cleanReg = (vehicleRegNo || '').toUpperCase().trim();

    let resolvedPartyId = partyId || '';
    if (partyType.toLowerCase() === 'customer') {
      resolvedPartyId = await financialService.resolveCustomerId({
        customerId: partyId,
        customerName: partyName,
        customerPhone: partyPhone
      }) || partyId;
    }

    const payment = await Payment.create({
      paymentId,
      receiptNo: paymentId,
      direction,
      paymentType: paymentType || (direction === 'IN' ? 'Payment In' : 'Payment Out'),
      category,
      amount: amt,
      paymentMode,
      partyId: resolvedPartyId,
      partyName: partyName.trim(),
      partyPhone: (partyPhone || '').trim(),
      partyType,
      vehicleId,
      vehicleRegNo: cleanReg,
      vehicleName,
      referenceId,
      transactionRef,
      paymentDate: payDateObj,
      status: 'Cleared',
      notes,
      recordedBy: req.user?.name || 'Admin'
    });

    // Sync operational showroom expense into Expense collection as well
    const EXPENSE_OUT_CATEGORIES = ['SALARY', 'RENT', 'FUEL', 'TEA_SNACKS', 'OFFICE_EXPENSE', 'SHOWROOM_EXPENSE', 'RTO_EXPENSE', 'WORKSHOP_LABOUR', 'SPARE_PARTS'];
    if (direction === 'OUT' && EXPENSE_OUT_CATEGORIES.includes(category)) {
      await Expense.create({
        expenseId: paymentId,
        title: notes || `${category.replace(/_/g, ' ')} — ${partyName.trim()}`,
        category,
        amount: amt,
        date: payDateObj,
        expense_date: payDateObj,
        payment_mode: paymentMode === 'Bank Transfer' ? 'Bank' : paymentMode,
        vendor_or_payee: partyName.trim(),
        vehicleRegNo: cleanReg,
        status: 'Approved',
        notes,
        approved_by: req.user?.name || 'Admin'
      }).catch(() => {});
    }

    // Auto post to Customer Ledger if Party is a Customer
    if (resolvedPartyId && partyType.toLowerCase() === 'customer') {
      const txType = direction === 'IN' ? 'CREDIT' : 'DEBIT';
      const ledgerCatMap = {
        VEHICLE_SALE: 'SALE',
        DOWN_PAYMENT: 'DOWN_PAYMENT',
        FINANCE_EMI: 'EMI_PAYMENT',
        LOAN_EMI: 'EMI_PAYMENT',
        LATE_FEE: 'LATE_FEE',
        REPAIR_BILL: 'REPAIR_BILL',
        SPARE_PARTS: 'SPARE_PARTS',
        RTO_AGENT_FEE: 'RTO'
      };
      await financialService.recordLedgerTransaction({
        customerId: resolvedPartyId,
        customerName: partyName.trim(),
        customerPhone: partyPhone || '',
        transactionType: txType,
        category: ledgerCatMap[category] || 'OTHER',
        amount: amt,
        referenceNo: paymentId,
        vehicleRegNo: cleanReg,
        paymentMode: payment.paymentMode,
        date: payDateObj,
        notes: notes || `Receipt Voucher #${paymentId} (${payment.paymentMode})`
      }).catch(() => {});
    }

    // Auto sync with VehicleSale if this payment is for a vehicle sale settlement
    if (direction === 'IN' && (category === 'VEHICLE_SALE' || category === 'DOWN_PAYMENT' || cleanReg || referenceId)) {
      try {
        let sale = null;
        if (referenceId) {
          sale = await VehicleSale.findOne({ $or: [{ saleId: referenceId }, { invoiceNo: referenceId }] });
        }
        if (!sale && notes) {
          const invMatch = notes.match(/#?([A-Za-z0-9_-]*INV[A-Za-z0-9_-]*)/i) || notes.match(/#([0-9A-Za-z_-]+)/);
          if (invMatch && invMatch[1]) {
            sale = await VehicleSale.findOne({ $or: [{ invoiceNo: invMatch[1] }, { saleId: invMatch[1] }] });
          }
        }
        if (!sale && cleanReg) {
          sale = await VehicleSale.findOne({
            $or: [{ registrationNo: cleanReg }, { registrationNumber: cleanReg }],
            balanceDue: { $gt: 0 }
          }).sort({ createdAt: -1 });
        }

        if (sale) {
          const newPaid = Number(sale.paidAmount || 0) + amt;
          const total = Number(sale.totalAmount || sale.sellingPrice || 0);
          const newBalance = Math.max(0, total - newPaid);
          sale.paidAmount = newPaid;
          sale.balanceDue = newBalance;
          if (newBalance <= 0) {
            sale.paymentStatus = 'Paid';
            sale.invoiceStatus = 'Settled';
          } else {
            sale.paymentStatus = 'Partial';
          }
          await sale.save();
        }
      } catch (saleErr) {
        console.error('Error auto-syncing sale with payment:', saleErr);
      }
    }

    logActivity({
      action: 'PAYMENT',
      module: 'PAYMENTS',
      description: `${direction === 'IN' ? 'Cash Receipt' : 'Payout Voucher'} #${paymentId}: ₹${amt.toLocaleString('en-IN')} (${payment.paymentMode}) ${direction === 'IN' ? 'from' : 'to'} ${partyName.trim()} [${category}].`,
      entityId: paymentId,
      entityType: 'Payment',
      severity: 'SUCCESS',
      metadata: { direction, amount: amt, paymentMode: payment.paymentMode, category, vehicleRegNo: cleanReg },
      req
    });

    res.status(201).json({
      success: true,
      data: payment
    });
  } catch (err) {
    console.error('Create payment error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Update a cashbook receipt or voucher entry (Admin correction)
exports.updatePayment = async (req, res) => {
  try {
    const { id } = req.params;
    let payment = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) payment = await Payment.findById(id);
    if (!payment) payment = await Payment.findOne({ paymentId: id });
    if (!payment) return res.status(404).json({ error: 'Payment record not found' });

    const beforeSnap = { amount: payment.amount, paymentMode: payment.paymentMode, category: payment.category, partyName: payment.partyName };
    const { amount, paymentMode, category, partyName, partyPhone, vehicleRegNo, transactionRef, paymentDate, notes } = req.body;
    if (amount !== undefined && Number(amount) > 0) payment.amount = Number(amount);
    if (paymentMode !== undefined) payment.paymentMode = paymentMode;
    if (category !== undefined) payment.category = category;
    if (partyName !== undefined && partyName.trim()) payment.partyName = partyName.trim();
    if (partyPhone !== undefined) payment.partyPhone = partyPhone.trim();
    if (vehicleRegNo !== undefined) payment.vehicleRegNo = vehicleRegNo.toUpperCase().trim();
    if (transactionRef !== undefined) payment.transactionRef = transactionRef;
    if (paymentDate !== undefined) payment.paymentDate = parseNoonDate(paymentDate);
    if (notes !== undefined) payment.notes = notes;

    await payment.save();

    logActivity({
      action: 'UPDATE',
      module: 'PAYMENTS',
      description: `Edited voucher #${payment.receiptNo || payment.paymentId} (${payment.partyName}): Amount ₹${beforeSnap.amount} -> ₹${payment.amount}, Mode ${beforeSnap.paymentMode} -> ${payment.paymentMode}.`,
      entityId: payment.receiptNo || payment.paymentId,
      entityType: 'Payment',
      severity: 'WARNING',
      metadata: { before: beforeSnap, after: { amount: payment.amount, paymentMode: payment.paymentMode, category: payment.category } },
      req
    });

    await Expense.updateOne(
      { expenseId: payment.paymentId },
      {
        $set: {
          amount: payment.amount,
          category: payment.category,
          vendor_or_payee: payment.partyName,
          vehicleRegNo: payment.vehicleRegNo,
          date: payment.paymentDate,
          notes: payment.notes
        }
      }
    ).catch(() => {});

    res.json({ success: true, data: payment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete a cashbook receipt or voucher entry cleanly
exports.deletePayment = async (req, res) => {
  try {
    const { id } = req.params;
    let payment = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) payment = await Payment.findById(id);
    if (!payment) payment = await Payment.findOne({ paymentId: id });
    if (!payment) return res.status(404).json({ error: 'Payment record not found' });

    await Promise.all([
      Payment.deleteOne({ _id: payment._id }),
      Expense.deleteMany({ expenseId: { $in: [payment.paymentId, payment.receiptNo] } }),
      LedgerEntry.deleteMany({ referenceNo: { $in: [payment.paymentId, payment.receiptNo] } })
    ]);

    logActivity({
      action: 'DELETE',
      module: 'PAYMENTS',
      description: `Deleted cashbook voucher #${payment.receiptNo || payment.paymentId} (₹${Number(payment.amount || 0).toLocaleString('en-IN')} · ${payment.partyName}).`,
      entityId: payment.receiptNo || payment.paymentId,
      entityType: 'Payment',
      severity: 'CRITICAL',
      metadata: { amount: payment.amount, direction: payment.direction, paymentMode: payment.paymentMode },
      req
    });

    res.json({ success: true, message: `Voucher ${payment.receiptNo || payment.paymentId} deleted.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get expenses
exports.getExpenses = async (req, res) => {
  try {
    const { category, search, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (category) filter.category = category;
    if (search) {
      const q = search.trim();
      filter.$or = [
        { expenseId: new RegExp(q, 'i') },
        { title: new RegExp(q, 'i') },
        { vendor_or_payee: new RegExp(q, 'i') },
        { vehicleRegNo: new RegExp(q, 'i') }
      ];
    }

    const total = await Expense.countDocuments(filter);
    const expenses = await Expense.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

    res.json({
      data: expenses,
      total,
      totalSpent,
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create expense
exports.createExpense = async (req, res) => {
  try {
    const {
      title,
      category = 'SHOWROOM_EXPENSE',
      amount,
      date,
      payment_mode = 'Cash',
      vendor_or_payee = '',
      vehicleRegNo = '',
      notes = ''
    } = req.body;

    const amt = Number(amount);
    if (!title || !amt || amt <= 0) {
      return res.status(400).json({ error: 'Title and positive amount required' });
    }

    const expenseId = `MDA-EXP-${Date.now().toString().slice(-6)}`;
    const dateObj = parseNoonDate(date);
    const expense = await Expense.create({
      expenseId,
      title: title.trim(),
      category,
      amount: amt,
      date: dateObj,
      expense_date: dateObj,
      payment_mode,
      vendor_or_payee,
      vehicleRegNo: vehicleRegNo ? vehicleRegNo.toUpperCase() : '',
      status: 'Approved',
      notes,
      approved_by: req.user?.name || 'Admin'
    });

    await Payment.create({
      paymentId: expenseId,
      receiptNo: expenseId,
      direction: 'OUT',
      paymentType: 'Payment Out',
      category: 'SHOWROOM_EXPENSE',
      amount: amt,
      paymentMode: payment_mode,
      partyName: vendor_or_payee || 'Showroom Vendor',
      partyType: 'Vendor',
      vehicleRegNo: vehicleRegNo ? vehicleRegNo.toUpperCase() : '',
      paymentDate: dateObj,
      status: 'Cleared',
      notes: `${category}: ${title}${notes ? ' · ' + notes : ''}`,
      recordedBy: req.user?.name || 'Admin'
    }).catch(() => {});

    res.status(201).json(expense);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete expense
exports.deleteExpense = async (req, res) => {
  try {
    const { id } = req.params;
    let expense = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) expense = await Expense.findById(id);
    if (!expense) expense = await Expense.findOne({ expenseId: id });
    if (!expense) return res.status(404).json({ error: 'Expense not found' });

    await Promise.all([
      Expense.findByIdAndDelete(expense._id),
      Payment.deleteMany({ paymentId: expense.expenseId })
    ]);
    res.json({ success: true, message: 'Expense deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
