const VehicleSale = require('../models/VehicleSale');
const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleRepair = require('../models/VehicleRepair');
const RtoRecord = require('../models/RtoRecord');
const Expense = require('../models/Expense');
const Customer = require('../models/Customer');
const Payment = require('../models/Payment');
const financialService = require('../services/financialService');
const { logActivity } = require('../services/activityLogger');

const generateSaleId = async (prefix = 'MDA-SALE') => {
  const count = await VehicleSale.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Fetch complete landed cost breakdown for a vehicle without duplication
// Calculates Total Investment = Purchase Price + Repair Cost + Spare Parts Cost + Labour Charges + RTO Expenses + Other Expenses
exports.getVehicleLandedCost = async (req, res) => {
  try {
    const { registrationNumber } = req.params;
    const regNo = (registrationNumber || '').trim().toUpperCase();

    if (!regNo) {
      return res.status(400).json({ error: 'Registration number is required' });
    }

    // 1. Vehicle Core Info
    const vehicle = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: regNo }
      ]
    });

    // 2. Original Purchase Record
    const purchase = await VehiclePurchase.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicle?.vehicleId || '' }
      ]
    });

    const purchasePrice = Number(purchase?.purchasePrice || purchase?.purchase_cost || vehicle?.purchaseCost || 0);

    // 3. Vehicle Repairs (Workshop Jobs)
    const repairs = await VehicleRepair.find({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicle?.vehicleId || '' }
      ]
    });

    let repairCost = 0;
    let sparePartsCost = 0;
    let labourCharges = 0;
    let otherRepairExpenses = 0;

    repairs.forEach(r => {
      sparePartsCost += Number(r.partsCost || 0);
      labourCharges += Number(r.labourCharges || 0);
      otherRepairExpenses += Number(r.otherRepairExpenses || 0);
      repairCost += Number(r.totalRepairCost || 0);
    });

    // Fallback if repair recorded directly on vehicle model
    if (repairCost === 0 && Number(vehicle?.repairCost || 0) > 0) {
      repairCost = Number(vehicle.repairCost);
    }

    // 4. RTO Expenses
    const rtoRecords = await RtoRecord.find({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicle?.vehicleId || '' }
      ]
    });

    let rtoExpenses = 0;
    rtoRecords.forEach(r => {
      rtoExpenses += Number(r.totalCost || (Number(r.amountPaidToAgent || 0) + Number(r.govtFee || 0)));
    });

    // 5. Other Specific Vehicle Expenses (Avoid duplicating repairs/parts/RTO)
    const otherExpRecords = await Expense.find({
      vehicleRegNo: regNo,
      category: { $nin: ['SPARE_PARTS', 'WORKSHOP_REPAIR', 'RTO_EXPENSE'] }
    });

    let otherExpenses = 0;
    otherExpRecords.forEach(e => {
      otherExpenses += Number(e.amount || 0);
    });

    // Total Landed Investment
    const totalInvestment = purchasePrice + repairCost + rtoExpenses + otherExpenses;

    res.json({
      success: true,
      data: {
        registrationNumber: regNo,
        vehicleName: vehicle ? `${vehicle.make || vehicle.brand} ${vehicle.model} ${vehicle.variant || ''}`.trim() : (purchase?.vehicleName || 'Vehicle'),
        purchasePrice,
        repairCost,
        sparePartsCost,
        labourCharges,
        otherRepairExpenses,
        rtoExpenses,
        otherExpenses,
        totalInvestment,
        suggestedSellingPrice: Number(vehicle?.sellingPrice || vehicle?.price || (totalInvestment * 1.15)),
        status: vehicle?.status || 'Available',
        purchaseDetails: purchase ? {
          purchaseId: purchase.purchaseId,
          sellerName: purchase.sellerName,
          purchaseDate: purchase.purchaseDate
        } : null,
        repairsCount: repairs.length,
        rtoCount: rtoRecords.length
      }
    });
  } catch (err) {
    console.error('getVehicleLandedCost error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Get all vehicle sales with filters and total profit/loss summary
exports.getSales = async (req, res) => {
  try {
    const { search, paymentStatus, fromDate, toDate, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (paymentStatus && paymentStatus !== 'ALL') {
      if (paymentStatus === 'PAID') filter.balanceDue = { $lte: 0 };
      else if (paymentStatus === 'PENDING') filter.balanceDue = { $gt: 0 };
      else filter.paymentStatus = paymentStatus;
    }

    if (fromDate || toDate) {
      filter.saleDate = {};
      if (fromDate) filter.saleDate.$gte = fromDate;
      if (toDate) filter.saleDate.$lte = toDate;
    }

    if (search) {
      const q = search.trim();
      filter.$or = [
        { saleId: new RegExp(q, 'i') },
        { invoiceNo: new RegExp(q, 'i') },
        { vehicleName: new RegExp(q, 'i') },
        { registrationNo: new RegExp(q, 'i') },
        { registrationNumber: new RegExp(q, 'i') },
        { customerName: new RegExp(q, 'i') },
        { customerPhone: new RegExp(q, 'i') }
      ];
    }

    const total = await VehicleSale.countDocuments(filter);
    const sales = await VehicleSale.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Calculate Summary Totals
    const allSales = await VehicleSale.find();
    let totalSalesRevenue = 0;
    let totalInvestmentCost = 0;
    let totalNetProfit = 0;
    let totalCollected = 0;
    let totalBalanceDue = 0;

    allSales.forEach(s => {
      const sPrice = Number(s.sellingPrice || s.totalAmount || s.price || 0);
      const inv = Number(s.totalInvestment || s.totalCost || 0);
      const prof = Number(s.netProfit !== undefined ? s.netProfit : (s.profit !== undefined ? s.profit : (sPrice - inv)));
      
      totalSalesRevenue += sPrice;
      totalInvestmentCost += inv;
      totalNetProfit += prof;
      totalCollected += Number(s.paidAmount || s.downPayment || 0);
      totalBalanceDue += Number(s.balanceDue || 0);
    });

    res.json({
      data: sales,
      total,
      summary: {
        totalSalesCount: allSales.length,
        totalSalesRevenue,
        totalInvestmentCost,
        totalNetProfit,
        totalCollected,
        totalBalanceDue,
        overallMarginPercentage: totalSalesRevenue > 0 ? ((totalNetProfit / totalSalesRevenue) * 100).toFixed(2) : 0
      },
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get single vehicle sale by ID or invoice
exports.getSaleById = async (req, res) => {
  try {
    const { id } = req.params;
    let sale = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) sale = await VehicleSale.findById(id);
    if (!sale) sale = await VehicleSale.findOne({ saleId: id });
    if (!sale) sale = await VehicleSale.findOne({ invoiceNo: id });
    if (!sale) return res.status(404).json({ error: 'Sale record not found' });
    res.json(sale);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create Vehicle Sale & mark vehicle Sold, calculating Investment and Profit/Loss
exports.createSale = async (req, res) => {
  try {
    const {
      vehicleId,
      vehicleName,
      registrationNumber,
      registrationNo,
      customerId,
      customerName,
      customerPhone,
      sellingPrice,
      sellingDate,
      saleDate,
      discount = 0,
      taxRate = 18,
      taxAmount = 0,
      downPayment = 0,
      paidAmount = 0,
      paymentMode = 'Cash',
      financeType = 'Self-Funded',
      documentsHandover = 'RC Smart Card, Valid Insurance, Form 29/30, Delivery Challan, 2 Keys',
      notes
    } = req.body;

    const regNo = (registrationNumber || registrationNo || '').trim().toUpperCase();
    const custName = (customerName || '').trim();
    const sPrice = Number(sellingPrice || req.body.totalAmount || 0);

    if (!regNo || !custName || sPrice <= 0) {
      return res.status(400).json({ error: 'Vehicle Registration Number, Customer Name, and valid Selling Price are required' });
    }

    // 1. Business Rule: Prevent duplicate selling records
    const existingSale = await VehicleSale.findOne({
      $or: [
        { registrationNumber: regNo },
        { registrationNo: regNo }
      ]
    });

    if (existingSale) {
      return res.status(400).json({
        error: `Vehicle ${regNo} has already been sold under Invoice #${existingSale.invoiceNo || existingSale.saleId}. Duplicate selling is blocked!`
      });
    }

    // 2. Fetch Landed Cost from original modules (Zero duplication)
    const vehicle = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicleId }
      ]
    });

    const purchase = await VehiclePurchase.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicle?.vehicleId || '' }
      ]
    });

    const purchasePrice = Number(req.body.purchasePrice !== undefined ? req.body.purchasePrice : (purchase?.purchasePrice || purchase?.purchase_cost || vehicle?.purchaseCost || 0));

    // Repairs
    const repairs = await VehicleRepair.find({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicle?.vehicleId || '' }
      ]
    });

    let repairCost = 0;
    let sparePartsCost = 0;
    let labourCharges = 0;
    repairs.forEach(r => {
      sparePartsCost += Number(r.partsCost || 0);
      labourCharges += Number(r.labourCharges || 0);
      repairCost += Number(r.totalRepairCost || 0);
    });
    if (repairCost === 0 && req.body.repairCost) repairCost = Number(req.body.repairCost);

    // RTO
    const rtoRecords = await RtoRecord.find({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicle?.vehicleId || '' }
      ]
    });
    let rtoExpenses = 0;
    rtoRecords.forEach(r => {
      rtoExpenses += Number(r.totalCost || (Number(r.amountPaidToAgent || 0) + Number(r.govtFee || 0)));
    });
    if (rtoExpenses === 0 && req.body.rtoExpenses) rtoExpenses = Number(req.body.rtoExpenses);

    // Other Expenses
    const otherExpRecords = await Expense.find({
      vehicleRegNo: regNo,
      category: { $nin: ['SPARE_PARTS', 'WORKSHOP_REPAIR', 'RTO_EXPENSE'] }
    });
    let otherExpenses = 0;
    otherExpRecords.forEach(e => {
      otherExpenses += Number(e.amount || 0);
    });
    if (otherExpenses === 0 && req.body.otherExpenses) otherExpenses = Number(req.body.otherExpenses);

    // Total Landed Investment
    const totalInvestment = Number(req.body.totalInvestment || (purchasePrice + repairCost + rtoExpenses + otherExpenses));

    // Net Profit / Loss = Selling Price - Total Investment
    const netProfit = sPrice - totalInvestment;

    const initialPaid = Number(paidAmount || downPayment || 0);
    const balanceDue = Math.max(0, sPrice - initialPaid);

    const saleId = await generateSaleId();
    const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;
    const finalSaleDate = sellingDate || saleDate || new Date().toISOString().substring(0, 10);

    const newSale = await VehicleSale.create({
      saleId,
      invoiceNo,
      saleOrderNumber: saleId,
      vehicleId: vehicle?.vehicleId || vehicleId || '',
      vehicleName: vehicleName || (vehicle ? `${vehicle.make || vehicle.brand} ${vehicle.model}` : 'Vehicle'),
      registrationNumber: regNo,
      registrationNo: regNo,
      customerId: customerId || '',
      customerName: custName,
      customerPhone: customerPhone || '',
      salesAgent: req.user?.name || 'Maa Durga Auto Admin',
      saleDate: finalSaleDate,
      sellingDate: finalSaleDate,
      deliveryDate: req.body.deliveryDate || finalSaleDate,
      
      // Landed Investment Breakdown
      purchasePrice,
      repairCost,
      sparePartsCost,
      labourCharges,
      rtoExpenses,
      otherExpenses,
      totalInvestment,
      totalCost: totalInvestment,
      
      // Selling & Profit
      sellingPrice: sPrice,
      totalAmount: sPrice,
      discount: Number(discount || 0),
      taxRate: Number(taxRate || 18),
      taxAmount: Number(taxAmount || 0),
      netProfit,
      profit: netProfit,
      
      // Payment Status
      paidAmount: initialPaid,
      downPayment: initialPaid,
      balanceDue,
      paymentMode,
      financeType,
      invoiceStatus: balanceDue === 0 ? 'Settled' : 'Pending',
      paymentStatus: balanceDue === 0 ? 'Completed' : 'Partial',
      status: 'Confirmed',
      documentsHandover,
      notes: notes || ''
    });

    // 3. Business Rule: Update Vehicle Status to 'Sold' so it disappears from available stock
    if (vehicle) {
      vehicle.status = 'Sold';
      vehicle.lifecycle_stage = 'SOLD';
      vehicle.stock = 0;
      vehicle.stock_quantity = 0;
      vehicle.sellingPrice = sPrice;
      vehicle.profit = netProfit;
      await vehicle.save();
    } else {
      await Vehicle.updateOne(
        { registrationNumber: regNo },
        { status: 'Sold', stock: 0, stock_quantity: 0 }
      );
    }

    // 4. Record Initial Payment in Cashbook if paid
    if (initialPaid > 0) {
      const validModes = ['Cash', 'Bank', 'UPI', 'Cheque', 'Net Banking', 'Bank Transfer', 'Online'];
      const safeMode = validModes.includes(paymentMode) ? paymentMode : 'Cash';
      await Payment.create({
        paymentId: `MDA-REC-${Date.now().toString().slice(-6)}`,
        receiptNo: `REC-${invoiceNo}`,
        direction: 'IN',
        paymentType: balanceDue === 0 ? 'Full Vehicle Settlement' : 'Vehicle Deal Down Payment',
        category: 'VEHICLE_SALE',
        amount: initialPaid,
        paymentMode: safeMode,
        partyId: customerId || '',
        partyName: custName,
        partyType: 'Customer',
        vehicleId: vehicle?.vehicleId || '',
        vehicleRegNo: regNo,
        vehicleName: newSale.vehicleName,
        referenceId: invoiceNo,
        transactionRef: invoiceNo,
        paymentDate: new Date(finalSaleDate),
        status: 'Cleared',
        notes: `Down payment for vehicle deal ${regNo} (Invoice #${invoiceNo})`,
        recordedBy: req.user?.name || 'Admin'
      });

      // Post Credit to Customer Ledger
      await financialService.recordLedgerTransaction({
        customerId: customerId || `cust-${Date.now()}`,
        customerName: custName,
        customerPhone,
        transactionType: 'CREDIT',
        category: 'DOWN_PAYMENT',
        amount: initialPaid,
        referenceNo: invoiceNo,
        vehicleRegNo: regNo,
        paymentMode,
        notes: `Vehicle sale initial payment against Invoice #${invoiceNo}`
      });
    }

    // Post Full Sale Debit to Customer Ledger
    await financialService.recordLedgerTransaction({
      customerId: customerId || `cust-${Date.now()}`,
      customerName: custName,
      customerPhone,
      transactionType: 'DEBIT',
      category: 'VEHICLE_SALE',
      amount: sPrice,
      referenceNo: invoiceNo,
      vehicleRegNo: regNo,
      paymentMode,
      notes: `Vehicle Sale Invoice #${invoiceNo} (${newSale.vehicleName})`
    });

    logActivity({
      action: 'PAYMENT',
      module: 'SALES',
      description: `Executed vehicle sales deal Invoice #${invoiceNo} for ${newSale.vehicleName} (${regNo}) to customer ${custName}. Selling Price: ₹${sPrice.toLocaleString('en-IN')}, Landed Profit: +₹${netProfit.toLocaleString('en-IN')}.`,
      entityId: invoiceNo,
      entityType: 'VehicleSale',
      severity: 'SUCCESS',
      metadata: { invoiceNo, sellingPrice: sPrice, netProfit, customer: custName, registrationNumber: regNo },
      req
    });

    res.status(201).json({
      success: true,
      message: `Vehicle ${regNo} successfully sold! Landed Profit: ₹${netProfit.toLocaleString('en-IN')}`,
      data: newSale
    });
  } catch (err) {
    console.error('createSale error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete / Revert Vehicle Sale and restore vehicle status to Available
exports.deleteSale = async (req, res) => {
  try {
    const { id } = req.params;
    let sale = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) sale = await VehicleSale.findById(id);
    if (!sale) sale = await VehicleSale.findOne({ saleId: id });
    if (!sale) sale = await VehicleSale.findOne({ invoiceNo: id });

    if (!sale) return res.status(404).json({ error: 'Sale record not found' });

    // Restore Vehicle Status
    const regNo = sale.registrationNumber || sale.registrationNo;
    if (regNo) {
      await Vehicle.updateOne(
        { registrationNumber: regNo },
        { status: 'Available', stock: 1, stock_quantity: 1, lifecycle_stage: 'READY_FOR_SALE' }
      );
    }

    await VehicleSale.deleteOne({ _id: sale._id });

    res.json({
      success: true,
      message: `Sale record ${sale.invoiceNo || sale.saleId} cancelled. Vehicle ${regNo} restored to Available stock.`
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
