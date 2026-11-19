const Payment = require('../models/Payment');
const Expense = require('../models/Expense');
const Customer = require('../models/Customer');
const financialService = require('../services/financialService');

const generatePaymentId = async (prefix = 'MDA-REC') => {
  const count = await Payment.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get centralized cashbook / payments list
exports.getPayments = async (req, res) => {
  try {
    const { direction, category, paymentMode, search, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (direction) filter.direction = direction;
    if (category) filter.category = category;
    if (paymentMode) filter.paymentMode = paymentMode;

    if (search) {
      const q = search.trim();
      filter.$or = [
        { paymentId: new RegExp(q, 'i') },
        { receiptNo: new RegExp(q, 'i') },
        { partyName: new RegExp(q, 'i') },
        { vehicleRegNo: new RegExp(q, 'i') },
        { transactionRef: new RegExp(q, 'i') }
      ];
    }

    const total = await Payment.countDocuments(filter);
    const payments = await Payment.find(filter)
      .sort({ paymentDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Cashbook Aggregation
    const allPayments = await Payment.find();
    let totalIn = 0;
    let totalOut = 0;
    let cashIn = 0;
    let bankIn = 0;
    let upiIn = 0;

    allPayments.forEach(p => {
      const amt = Number(p.amount || 0);
      if (p.direction === 'IN') {
        totalIn += amt;
        if (p.paymentMode === 'Cash') cashIn += amt;
        else if (p.paymentMode === 'Bank' || p.paymentMode === 'Cheque') bankIn += amt;
        else if (p.paymentMode === 'UPI') upiIn += amt;
      } else {
        totalOut += amt;
      }
    });

    res.json({
      data: payments,
      total,
      cashbookSummary: {
        totalMoneyIn: totalIn,
        totalMoneyOut: totalOut,
        netCashbookBalance: totalIn - totalOut,
        breakdownIn: {
          cash: cashIn,
          bank: bankIn,
          upi: upiIn
        }
      },
      page: Number(page),
      pages: Math.ceil(total / limit)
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

// @desc Create centralized payment entry (In or Out)
exports.createPayment = async (req, res) => {
  try {
    const {
      direction = 'IN', // 'IN' or 'OUT'
      paymentType,
      category = 'VEHICLE_SALE',
      amount,
      paymentMode = 'Cash',
      partyId,
      partyName,
      partyType = 'Customer',
      vehicleId,
      vehicleRegNo,
      vehicleName,
      referenceId,
      transactionRef,
      paymentDate,
      notes
    } = req.body;

    const amt = Number(amount);
    if (!amt || amt <= 0 || !partyName) {
      return res.status(400).json({ error: 'Valid positive amount and Party Name are required' });
    }

    const prefix = direction === 'IN' ? 'MDA-REC' : 'MDA-VOUCH';
    const paymentId = await generatePaymentId(prefix);

    const payment = await Payment.create({
      paymentId,
      receiptNo: paymentId,
      direction,
      paymentType: paymentType || (direction === 'IN' ? 'Payment In' : 'Payment Out'),
      category,
      amount: amt,
      paymentMode,
      partyId: partyId || '',
      partyName: partyName.trim(),
      partyType,
      vehicleId: vehicleId || '',
      vehicleRegNo: (vehicleRegNo || '').toUpperCase(),
      vehicleName: vehicleName || '',
      referenceId: referenceId || '',
      transactionRef: transactionRef || '',
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      status: 'Cleared',
      notes: notes || '',
      recordedBy: req.user?.name || 'Admin'
    });

    // Auto post to Customer Ledger if Party is a Customer
    if (partyId && partyType.toLowerCase() === 'customer') {
      const txType = direction === 'IN' ? 'CREDIT' : 'DEBIT';
      await financialService.recordLedgerTransaction({
        customerId: partyId,
        customerName: partyName,
        transactionType: txType,
        category: category,
        amount: amt,
        referenceNo: paymentId,
        vehicleRegNo,
        paymentMode,
        notes: `Receipt Voucher #${paymentId} (${paymentMode})`
      });
    }

    res.status(201).json({
      success: true,
      data: payment
    });
  } catch (err) {
    console.error('Create payment error:', err);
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
      category = 'Showroom Operational',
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
    const expense = await Expense.create({
      expenseId,
      title: title.trim(),
      category,
      amount: amt,
      date: date ? new Date(date) : new Date(),
      expense_date: date ? new Date(date) : new Date(),
      payment_mode,
      vendor_or_payee,
      vehicleRegNo: vehicleRegNo ? vehicleRegNo.toUpperCase() : '',
      status: 'Approved',
      notes,
      approved_by: req.user?.name || 'Admin'
    });

    // Also record outflow in Centralized Payment collection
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
      paymentDate: expense.date,
      status: 'Cleared',
      notes: `${category}: ${title}`,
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

    await Expense.findByIdAndDelete(expense._id);
    res.json({ success: true, message: 'Expense deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
