const LedgerEntry = require('../models/LedgerEntry');
const Customer = require('../models/Customer');
const financialService = require('../services/financialService');

// @desc Get all ledger entries with pagination & search
exports.getAllLedgerEntries = async (req, res) => {
  try {
    const { search, transactionType, fromDate, toDate, page = 1, limit = 50 } = req.query;
    const filter = {};

    if (transactionType && transactionType !== 'ALL') {
      filter.transactionType = transactionType;
    }

    if (fromDate || toDate) {
      filter.date = {};
      if (fromDate) filter.date.$gte = new Date(fromDate);
      if (toDate) filter.date.$lte = new Date(toDate);
    }

    if (search) {
      const q = search.trim();
      filter.$or = [
        { customerName: new RegExp(q, 'i') },
        { customerPhone: new RegExp(q, 'i') },
        { vehicleRegNo: new RegExp(q, 'i') },
        { referenceNo: new RegExp(q, 'i') },
        { notes: new RegExp(q, 'i') }
      ];
    }

    const total = await LedgerEntry.countDocuments(filter);
    const entries = await LedgerEntry.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Dealership-wide balance calculations
    const all = await LedgerEntry.find({});
    let totalDebits = 0;
    let totalCredits = 0;
    all.forEach(e => {
      totalDebits += Number(e.debitAmount || 0);
      totalCredits += Number(e.creditAmount || 0);
    });

    res.json({
      data: entries,
      total,
      summary: {
        totalDebits,
        totalCredits,
        netReceivable: totalDebits - totalCredits
      },
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get customer ledger statement with opening & running balance
exports.getCustomerLedger = async (req, res) => {
  try {
    const { customerId } = req.params;
    const { fromDate, toDate } = req.query;

    const filter = {
      $or: [
        { customerId },
        { customerName: customerId }
      ]
    };

    if (fromDate || toDate) {
      filter.date = {};
      if (fromDate) filter.date.$gte = new Date(fromDate);
      if (toDate) filter.date.$lte = new Date(toDate);
    }

    const customer = await Customer.findOne({
      $or: [
        { customerId },
        { _id: customerId.match(/^[0-9a-fA-F]{24}$/) ? customerId : null },
        { mobile: customerId }
      ]
    });

    const entries = await LedgerEntry.find(filter).sort({ date: 1, createdAt: 1 });

    let totalDebits = 0;
    let totalCredits = 0;
    entries.forEach(e => {
      totalDebits += Number(e.debitAmount || 0);
      totalCredits += Number(e.creditAmount || 0);
    });

    const netClosingBalance = totalDebits - totalCredits;

    res.json({
      customer: customer || { customerId, name: customerId },
      summary: {
        totalDebits,
        totalCredits,
        netClosingBalance,
        status: netClosingBalance > 0 ? 'Customer Owes Dealership' : (netClosingBalance < 0 ? 'Dealership Owes Customer' : 'Settled / Nil Balance')
      },
      entries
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
      transactionType,
      category = 'OTHER',
      amount,
      referenceNo,
      vehicleRegNo,
      paymentMode = 'Cash',
      notes
    } = req.body;

    if (!customerId || !transactionType || !amount || amount <= 0) {
      return res.status(400).json({ error: 'Customer ID, Transaction Type (DEBIT/CREDIT), and positive Amount are required' });
    }

    const ref = referenceNo || `MDA-ADJ-${Date.now().toString().slice(-6)}`;
    const entry = await financialService.recordLedgerTransaction({
      customerId,
      customerName: customerName || 'Valued Customer',
      customerPhone,
      transactionType,
      category,
      amount,
      referenceNo: ref,
      vehicleRegNo,
      paymentMode,
      notes,
      loggedBy: req.user?.name || 'Admin'
    });

    res.status(201).json({
      success: true,
      data: entry
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
