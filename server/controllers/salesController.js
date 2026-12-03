const VehicleSale = require('../models/VehicleSale');
const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleRepair = require('../models/VehicleRepair');
const Part = require('../models/Part');
const RtoRecord = require('../models/RtoRecord');
const Expense = require('../models/Expense');
const Customer = require('../models/Customer');
const Payment = require('../models/Payment');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const LoanRecord = require('../models/LoanRecord');
const financialService = require('../services/financialService');
const { sumRtoSpend, syncVehicleRtoCost } = require('../services/rtoCostService');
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

    // 4. RTO Expenses already sitting on this car (files, transfer fees, agent diary)
    const rtoSpend = await sumRtoSpend(regNo);
    const rtoExpenses = rtoSpend.total;
    const rtoRecords = await RtoRecord.find({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicle?.vehicleId || '' }
      ]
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

    // Check if vehicle has already been sold and has warranty claims
    const existingSale = await VehicleSale.findOne({
      $or: [
        { registrationNumber: regNo },
        { registrationNo: regNo }
      ]
    });

    const warrantyClaimsCost = Number(existingSale?.warrantyClaimsCost || 0);
    const saleNetProfit = Number(existingSale?.netProfit || 0);
    const adjustedNetProfit = Number(existingSale?.adjustedNetProfit !== undefined ? existingSale.adjustedNetProfit : (saleNetProfit - warrantyClaimsCost));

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
        rtoFileCost: rtoSpend.files,
        rtoTransferCost: rtoSpend.transferFees,
        rtoDiaryCost: rtoSpend.diary,
        otherExpenses,
        totalInvestment,
        spentWithWarranty: totalInvestment + warrantyClaimsCost,
        suggestedSellingPrice: Number(vehicle?.sellingPrice || vehicle?.price || (totalInvestment * 1.15)),
        status: vehicle?.status || 'Available',
        warrantyClaimsCost,
        adjustedNetProfit,
        isSold: !!existingSale,
        saleDetails: existingSale ? {
          invoiceNo: existingSale.invoiceNo,
          customerName: existingSale.customerName,
          sellingPrice: existingSale.sellingPrice,
          warrantyPeriodDays: existingSale.warrantyPeriodDays || 30,
          warrantyClaimsCount: (existingSale.warrantyClaims || []).length
        } : null,
        purchaseDetails: purchase ? {
          purchaseId: purchase.purchaseId,
          sellerName: purchase.sellerName,
          purchaseDate: purchase.purchaseDate,
          challanStatus: purchase.challanStatus || 'None',
          pendingChallanAmount: purchase.pendingChallanAmount || 0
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
    let totalWarrantyClaimsCost = 0;
    let totalAdjustedNetProfit = 0;
    let totalCollected = 0;
    let totalBalanceDue = 0;

    allSales.forEach(s => {
      const sPrice = Number(s.sellingPrice || s.totalAmount || s.price || 0);
      const inv = Number(s.totalInvestment || s.totalCost || 0);
      const wCost = Number(s.warrantyClaimsCost || 0);
      const prof = Number(s.netProfit !== undefined ? s.netProfit : (s.profit !== undefined ? s.profit : (sPrice - inv)));
      const adjProf = Number(s.adjustedNetProfit !== undefined ? s.adjustedNetProfit : (prof - wCost));
      
      totalSalesRevenue += sPrice;
      totalInvestmentCost += inv + wCost;
      totalNetProfit += prof;
      totalWarrantyClaimsCost += wCost;
      totalAdjustedNetProfit += adjProf;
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
        totalWarrantyClaimsCost,
        totalAdjustedNetProfit,
        totalCollected,
        totalBalanceDue,
        overallMarginPercentage: totalSalesRevenue > 0 ? ((totalAdjustedNetProfit / totalSalesRevenue) * 100).toFixed(2) : 0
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
    await syncVehicleRtoCost(regNo);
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

    // Repairs: Strictly eligible active Pre-Delivery Refurbishment (exclude cancelled repairs and customer workshop repairs)
    const repairs = await VehicleRepair.find({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicle?.vehicleId || '' }
      ],
      workflowType: { $ne: 'CUSTOMER_WORKSHOP' },
      isWarrantyClaim: { $ne: true },
      repairType: { $ne: 'Warranty Claim (After-Sale Complaint)' },
      status: { $ne: 'Cancelled' },
      repairStatus: { $ne: 'Cancelled' }
    });

    let repairCost = 0;
    let sparePartsCost = 0;
    let labourCharges = 0;
    repairs.forEach(r => {
      sparePartsCost += Number(r.partsCost || 0);
      labourCharges += Number(r.labourCharges || 0);
      repairCost += Number(r.totalRepairCost || 0);
    });
    if (repairCost === 0 && Number(vehicle?.repairCost || 0) > 0) repairCost = Number(vehicle.repairCost);
    if (repairCost === 0 && req.body.repairCost) repairCost = Number(req.body.repairCost);

    // RTO already written onto the car. Kept as its own line so the sale shows the split.
    const saleRto = await sumRtoSpend(regNo);
    let rtoExpenses = saleRto.total;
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

    // Ancillary vehicle costs (challan, transport, documentation, other)
    const ancillaryCosts = (Number(vehicle?.challanCost) || 0) +
                           (Number(vehicle?.transportationCost) || 0) +
                           (Number(vehicle?.documentationCost) || 0) +
                           (Number(vehicle?.otherCost) || 0);

    // Authoritative Total Landed Investment
    const vehicleAuthoritativeCost = Number(vehicle?.totalCost || vehicle?.landedCost || 0);
    const totalInvestment = Number(
      req.body.totalInvestment ||
      (vehicleAuthoritativeCost > 0 ? vehicleAuthoritativeCost : (purchasePrice + repairCost + rtoExpenses + otherExpenses + ancillaryCosts))
    );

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
      warrantyPeriodDays: Number(req.body.warrantyPeriodDays || 30),
      warrantyClaimsCost: 0,
      adjustedNetProfit: netProfit,
      warrantyClaims: [],
      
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
      vehicle.buyerName = custName;
      vehicle.buyer_name = custName;
      vehicle.buyerPhone = customerPhone || '';
      vehicle.buyer_phone = customerPhone || '';
      vehicle.saleInvoiceNo = invoiceNo;
      vehicle.soldDate = new Date(finalSaleDate);
      await vehicle.save();
    } else {
      await Vehicle.updateOne(
        { registrationNumber: regNo },
        { 
          status: 'Sold', 
          lifecycle_stage: 'SOLD',
          stock: 0, 
          stock_quantity: 0,
          buyerName: custName,
          buyer_name: custName,
          buyerPhone: customerPhone || '',
          buyer_phone: customerPhone || '',
          saleInvoiceNo: invoiceNo,
          soldDate: new Date(finalSaleDate)
        }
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

    // 5. Auto-register or link Buyer in Customer directory
    let buyerCustomer = null;
    if (customerPhone) {
      buyerCustomer = await Customer.findOne({ mobile: customerPhone.trim() });
    }
    if (!buyerCustomer && custName) {
      buyerCustomer = await Customer.findOne({ name: custName.trim() });
    }
    if (!buyerCustomer && custName) {
      const newCustId = customerId || `MDA-CUST-${Math.floor(1000 + Math.random() * 9000)}`;
      buyerCustomer = await Customer.create({
        customerId: newCustId,
        name: custName.trim(),
        mobile: (customerPhone || '9876543210').trim(),
        address: req.body.address || req.body.customerAddress || 'Raipur',
        partyType: 'CUSTOMER',
        remarks: `Auto-registered from sales deal Invoice #${invoiceNo} (${regNo})`
      }).catch(() => null);
    } else if (buyerCustomer && buyerCustomer.partyType === 'SELLER') {
      buyerCustomer.partyType = 'BOTH';
      await buyerCustomer.save().catch(() => {});
    }

    // 6. Auto-initiate Ownership Transfer in RTO Workflow
    try {
      const sellerParty = vehicle?.sellerName || purchase?.sellerName || 'Amitabh Dubey';
      const sellerMob = vehicle?.sellerPhone || purchase?.sellerPhone || '';
      const transferId = `MDA-TRF-${Date.now().toString().slice(-4)}-${Math.floor(100 + Math.random() * 900)}`;
      await OwnershipTransfer.create({
        transferId,
        vehicleId: vehicle?.vehicleId || '',
        vehicleName: newSale.vehicleName,
        registrationNumber: regNo,
        currentOwner: sellerParty,
        newOwner: custName,
        buyerPhone: customerPhone || '',
        sellerPhone: sellerMob,
        rtoOffice: 'Raipur RTO (CG-04)',
        transferStatus: 'Pending',
        status: 'Pending',
        rtoSubmissionDate: new Date(),
        documentsSentToRTO: documentsHandover || 'Original RC, Form 29, Form 30, Buyer Aadhaar, Seller NOC',
        documentsPending: 'None',
        sellerOtpStatus: 'Pending',
        buyerOtpStatus: 'Pending',
        remarks: `Auto-initiated from Sale Invoice #${invoiceNo}`,
        linkedSaleId: newSale.saleId
      });
    } catch (trfErr) {
      console.warn('Auto OwnershipTransfer creation warning:', trfErr.message);
    }

    // 7. Auto-initiate RTO Record in RTO Management
    try {
      const rtoRecordId = `MDA-RTO-${Date.now().toString().slice(-4)}-${Math.floor(100 + Math.random() * 900)}`;
      await RtoRecord.create({
        rtoRecordId,
        vehicleId: vehicle?.vehicleId || '',
        vehicleName: newSale.vehicleName,
        registrationNumber: regNo,
        serviceType: 'Ownership Transfer',
        serviceStatus: 'Pending',
        status: 'Pending',
        applicationDate: new Date(),
        documentSubmissionDetails: 'Auto-submitted from Showroom Vehicle Sales Desk',
        agentName: 'Raipur RTO Associate',
        remarks: `Generated from vehicle sale Invoice #${invoiceNo} to ${custName}`
      });
    } catch (rtoErr) {
      console.warn('Auto RtoRecord creation warning:', rtoErr.message);
    }

    // 8. Auto-initiate Finance Case in Loan Management if balance is financed
    if (balanceDue > 0) {
      try {
        const loanId = `MDA-LOAN-${Date.now().toString().slice(-4)}-${Math.floor(100 + Math.random() * 900)}`;
        await LoanRecord.create({
          loanId,
          loanType: 'Refinance',
          vehicleId: vehicle?.vehicleId || '',
          registrationNumber: regNo,
          vehicleName: newSale.vehicleName,
          customerId: buyerCustomer?.customerId || customerId || '',
          customer: custName,
          customerName: custName,
          customerPhone: customerPhone || '',
          loanDate: new Date(finalSaleDate),
          loanAmount: balanceDue,
          totalPayable: balanceDue,
          outstandingAmount: balanceDue,
          totalEMI: 12,
          emiDueDate: 10,
          emiAmount: Math.round(balanceDue / 12),
          accountClosedStatus: 'Active',
          remarks: `Auto-created vehicle finance file for Invoice #${invoiceNo} (Balance Due: ₹${balanceDue.toLocaleString('en-IN')})`
        });
      } catch (loanErr) {
        console.warn('Auto LoanRecord creation warning:', loanErr.message);
      }
    }

    // 9. Update procurement purchase record with live vehicle status
    if (purchase) {
      purchase.vehicleStatus = 'Sold';
      await purchase.save().catch(() => {});
    }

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

const SHOWROOM_TIMEZONE = 'Asia/Kolkata';

const toShowroomCalendarDayMs = (input) => {
  if (input === null || input === undefined || input === '') return null;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;
    const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
      const y = Number(dateOnlyMatch[1]);
      const m = Number(dateOnlyMatch[2]);
      const d = Number(dateOnlyMatch[3]);
      const check = new Date(Date.UTC(y, m - 1, d));
      if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
        return null;
      }
      return Date.UTC(y, m - 1, d);
    }
  }
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return null;
  const istDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOWROOM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(parsed);
  const [y, m, d] = istDateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

// @desc Record an After-Sale 1-Month Warranty Claim (Complaint, repairs, parts deduction, profit reduction)
exports.recordWarrantyClaim = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      customerComplaint,
      partsReplaced = [], // [{ partId, partName, partNumber, quantity, unitCost }]
      partsCost = 0,
      labourCost = 0,
      technicianName = 'Maa Auto Workshop Technician',
      resolutionSummary = '',
      costBorneBy = 'Dealership (Warranty Cost)'
    } = req.body;

    if (!customerComplaint) {
      return res.status(400).json({ error: 'Customer complaint details are required' });
    }

    // 1. Locate the vehicle sale record
    let sale = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) sale = await VehicleSale.findById(id);
    if (!sale) sale = await VehicleSale.findOne({ saleId: id });
    if (!sale) sale = await VehicleSale.findOne({ invoiceNo: id });
    if (!sale) sale = await VehicleSale.findOne({ registrationNumber: id.trim().toUpperCase() });

    if (!sale) {
      return res.status(404).json({ error: 'Vehicle sale record not found' });
    }

    // Enforce configured 1-Month (30-day) warranty eligibility on backend using Asia/Kolkata calendar dates
    const rawSaleDate = sale.saleDate || sale.createdAt;
    const saleDayStart = toShowroomCalendarDayMs(rawSaleDate);
    if (saleDayStart === null) {
      return res.status(400).json({ error: 'Cannot verify warranty eligibility: sale date is invalid or missing.' });
    }

    if (req.body.complaintDate !== undefined && (req.body.complaintDate === null || String(req.body.complaintDate).trim() === '')) {
      return res.status(400).json({ error: 'Invalid complaint date provided.' });
    }
    const claimInput = req.body.complaintDate !== undefined ? req.body.complaintDate : new Date();
    const claimDayStart = toShowroomCalendarDayMs(claimInput);
    if (claimDayStart === null) {
      return res.status(400).json({ error: 'Invalid complaint date provided.' });
    }

    const elapsedDays = Math.floor((claimDayStart - saleDayStart) / (1000 * 60 * 60 * 24));
    const periodDays = Number(sale.warrantyPeriodDays || 30);

    if (elapsedDays < 0) {
      return res.status(400).json({ error: 'Complaint date cannot be earlier than the vehicle sale date.' });
    }
    if (elapsedDays > periodDays) {
      return res.status(400).json({
        error: `Warranty period expired: ${periodDays}-day showroom warranty ended (${elapsedDays} days elapsed since sale).`
      });
    }

    const claimCost = Number(partsCost || 0) + Number(labourCost || 0);
    const claimId = `MDA-WNTY-${Date.now().toString().slice(-6)}`;
    const regNo = sale.registrationNumber || sale.registrationNo;

    // 2. Inventory Deduction for replaced spare parts
    const partsSummaryList = [];
    if (Array.isArray(partsReplaced) && partsReplaced.length > 0) {
      for (const item of partsReplaced) {
        const qty = Number(item.quantity || 1);
        const cost = Number(item.unitCost || 0);
        const pName = item.partName || 'Spare Part';

        if (item.partId) {
          const part = await Part.findById(item.partId);
          if (part) {
            part.quantity = Math.max(0, (part.quantity || part.stock || 0) - qty);
            part.stock = part.quantity;
            part.currentStock = part.quantity;

            part.stockMovements = part.stockMovements || [];
            part.stockMovements.push({
              type: 'OUT',
              quantity: qty,
              reason: `Warranty Replacement (Claim #${claimId}): ${customerComplaint}`,
              vehicleRegNo: regNo,
              date: new Date(),
              loggedBy: req.user?.name || 'Admin'
            });

            part.vehicleUsage = part.vehicleUsage || [];
            part.vehicleUsage.push({
              vehicleId: sale.vehicleId || '',
              vehicleRegNo: regNo,
              quantity: qty,
              usedAt: new Date(),
              jobCardNo: claimId
            });

            await part.save();
          }
        }
        partsSummaryList.push(`${pName} (x${qty}) ₹${cost * qty}`);
      }
    }

    // 3. Create a Workshop Repair Job marked as Warranty Claim
    const repairCount = await VehicleRepair.countDocuments();
    const repairId = `MDA-REP-WNTY-${(repairCount + 1).toString().padStart(4, '0')}`;
    
    const formattedSpareParts = (Array.isArray(partsReplaced) ? partsReplaced : []).map((p, idx) => ({
      partId: String(p.partId || `PART-WNTY-${idx + 1}`),
      sku: String(p.sku || ''),
      partName: String(p.partName || 'Replacement Part'),
      quantity: Number(p.quantity || 1),
      unitCost: Number(p.unitCost || 0),
      sellingPrice: Number(p.unitCost || 0),
      totalCost: Number((p.unitCost || 0) * (p.quantity || 1))
    }));

    const safeCostBorneBy = costBorneBy.includes('Customer') ? 'Customer' : (costBorneBy.includes('Shared') ? 'Shared' : 'Dealership (Full)');

    const repairJob = await VehicleRepair.create({
      repairId,
      vehicleId: sale.vehicleId || '',
      registrationNumber: regNo,
      registration_no: regNo,
      vehicleName: sale.vehicleName,
      repairType: 'Warranty Claim (After-Sale Complaint)',
      isWarrantyClaim: true,
      warrantyClaimDetails: {
        saleId: sale.saleId,
        invoiceNo: sale.invoiceNo,
        complaintReportedDate: new Date(),
        warrantyCovered: true,
        costBorneBy: safeCostBorneBy
      },
      technicianName: technicianName || 'Workshop Mechanic',
      repairDate: new Date(),
      repairDescription: `[1-Month Warranty Claim] Complaint: ${customerComplaint}. Resolution: ${resolutionSummary || 'Repaired/Replaced parts'}.`,
      complaint: customerComplaint,
      sparePartsUsed: formattedSpareParts,
      partsCost: Number(partsCost || 0),
      labourCharges: Number(labourCost || 0),
      totalRepairCost: claimCost,
      repairStatus: 'Completed',
      status: 'Completed',
      paymentStatus: 'Free Under Warranty'
    });

    // 4. Update VehicleSale warranty tracking & calculate adjustedNetProfit
    sale.warrantyClaims = sale.warrantyClaims || [];
    sale.warrantyClaims.push({
      claimId,
      complaintDate: new Date(),
      customerComplaint,
      complaintText: customerComplaint,
      resolvedDate: new Date(),
      repairJobId: repairId,
      partsCost: Number(partsCost || 0),
      labourCost: Number(labourCost || 0),
      totalClaimCost: claimCost,
      costBorne: claimCost,
      partsReplaced,
      technicianName,
      resolutionSummary,
      costBorneBy: safeCostBorneBy
    });

    sale.warrantyClaimsCost = (Number(sale.warrantyClaimsCost) || 0) + claimCost;
    sale.adjustedNetProfit = (Number(sale.netProfit) || 0) - sale.warrantyClaimsCost;
    await sale.save();

    // Purchase price stays. Warranty is added into what was spent, and the car's profit follows.
    await financialService.applyWarrantyToSoldVehicle(sale);

    // 6. Log in ActivityLog
    logActivity({
      action: 'UPDATE',
      module: 'SALES',
      description: `Logged 1-Month Warranty Claim #${claimId} for vehicle ${regNo}. Complaint: "${customerComplaint}". Claim Cost: ₹${claimCost.toLocaleString('en-IN')}. Deal Landed Profit adjusted from ₹${(sale.netProfit || 0).toLocaleString('en-IN')} to ₹${sale.adjustedNetProfit.toLocaleString('en-IN')}.`,
      entityId: claimId,
      entityType: 'VehicleSale',
      severity: 'WARNING',
      metadata: { invoiceNo: sale.invoiceNo, registrationNumber: regNo, claimCost, adjustedNetProfit: sale.adjustedNetProfit },
      req
    });

    res.json({
      success: true,
      message: `Warranty claim logged successfully. ₹${claimCost.toLocaleString('en-IN')} deducted from deal profit.`,
      claimId,
      warrantyClaimsCost: sale.warrantyClaimsCost,
      adjustedNetProfit: sale.adjustedNetProfit,
      sale
    });
  } catch (err) {
    console.error('recordWarrantyClaim error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Fetch complete Pre-Delivery Work Proof & Warranty Sheet for a vehicle
// Resolves customer disputes by providing full audit trail of pre-delivery jobs, parts, RTO status, and warranty terms
exports.getVehicleWorkProof = async (req, res) => {
  try {
    const { registrationNumber } = req.params;
    const regNo = (registrationNumber || '').trim().toUpperCase();

    if (!regNo) {
      return res.status(400).json({ error: 'Registration number is required' });
    }

    // Vehicle Core
    const vehicle = await Vehicle.findOne({
      $or: [{ registrationNumber: regNo }, { vehicleId: regNo }]
    });

    // Purchase Record (Acquisition proof, Challan status, Documents)
    const purchase = await VehiclePurchase.findOne({
      $or: [{ registrationNumber: regNo }, { vehicleId: vehicle?.vehicleId || '' }]
    });

    // All Workshop Repairs
    const repairs = await VehicleRepair.find({
      $or: [{ registrationNumber: regNo }, { vehicleId: vehicle?.vehicleId || '' }]
    }).sort({ repairDate: 1, createdAt: 1 });

    const activeRepairs = repairs.filter(r => r.repairStatus !== 'Cancelled' && r.status !== 'Cancelled');
    const preDeliveryRepairs = activeRepairs.filter(r => !r.isWarrantyClaim && r.repairType !== 'Warranty Claim (After-Sale Complaint)');
    const warrantyRepairs = activeRepairs.filter(r => r.isWarrantyClaim || r.repairType === 'Warranty Claim (After-Sale Complaint)');

    // Pre-delivery parts and labour summary
    let preDeliveryPartsCost = 0;
    let preDeliveryLabourCost = 0;
    let preDeliveryTotalCost = 0;
    const preDeliveryJobsList = [];

    preDeliveryRepairs.forEach(r => {
      const pCost = Number(r.partsCost ?? r.sparePartsCost ?? 0);
      const lCost = Number(r.labourCharges ?? r.labourCost ?? 0);
      const oCost = Number(r.otherRepairExpenses ?? 0);
      const tCost = Number(r.totalRepairCost ?? r.actualCost ?? (pCost + lCost + oCost));

      preDeliveryPartsCost += pCost;
      preDeliveryLabourCost += lCost;
      preDeliveryTotalCost += tCost;
      let formattedParts = 'None';
      if (Array.isArray(r.sparePartsUsed) && r.sparePartsUsed.length > 0) {
        formattedParts = r.sparePartsUsed.map(p => {
          if (typeof p === 'object' && p !== null) {
            return `${p.partName || p.name || 'Spare Part'} (x${p.quantity || 1})`;
          }
          return String(p);
        }).join(', ');
      } else if (typeof r.sparePartsUsed === 'object' && r.sparePartsUsed !== null) {
        formattedParts = r.sparePartsUsed.partName || r.sparePartsUsed.name || 'Spare Part';
      } else if (r.sparePartsUsed) {
        formattedParts = String(r.sparePartsUsed);
      }

      preDeliveryJobsList.push({
        repairId: r.repairId,
        date: r.repairDate,
        jobType: r.repairType || 'Pre-Delivery Refurbishment',
        mechanic: r.technicianName || r.mechanicName || 'Workshop',
        description: r.repairDescription || r.description,
        partsUsed: formattedParts,
        partsCost: pCost,
        labourCost: lCost,
        totalCost: tCost
      });
    });

    // RTO Clearances
    const rtoRecords = await RtoRecord.find({
      $or: [{ registrationNumber: regNo }, { vehicleId: vehicle?.vehicleId || '' }]
    });

    // Sale record & Warranty status
    const sale = await VehicleSale.findOne({
      $or: [{ registrationNumber: regNo }, { registrationNo: regNo }]
    });

    // Calculate Days since sale & Warranty validity in Asia/Kolkata calendar days
    let warrantyDaysRemaining = 0;
    let isWarrantyActive = false;
    if (sale && (sale.saleDate || sale.createdAt)) {
      const saleDayStart = toShowroomCalendarDayMs(sale.saleDate || sale.createdAt);
      const todayDayStart = toShowroomCalendarDayMs(new Date());
      if (saleDayStart !== null && todayDayStart !== null) {
        const periodDays = Number(sale.warrantyPeriodDays || 30);
        const elapsedDays = Math.floor((todayDayStart - saleDayStart) / (1000 * 60 * 60 * 24));
        warrantyDaysRemaining = Math.max(0, periodDays - elapsedDays);
        isWarrantyActive = elapsedDays >= 0 && elapsedDays <= periodDays;
      }
    }

    const purchasePrice = Number(purchase?.purchasePrice || purchase?.purchase_cost || vehicle?.purchaseCost || 0);
    const sellingPrice = Number(sale?.sellingPrice || sale?.totalAmount || 0);
    const originalNetProfit = Number(sale?.netProfit || (sellingPrice - (purchasePrice + preDeliveryTotalCost)));
    const warrantyClaimsCost = Number(sale?.warrantyClaimsCost || 0);
    const adjustedNetProfit = Number(sale?.adjustedNetProfit !== undefined ? sale.adjustedNetProfit : (originalNetProfit - warrantyClaimsCost));

    res.json({
      success: true,
      data: {
        registrationNumber: regNo,
        vehicle: {
          make: vehicle?.make || vehicle?.brand || '',
          model: vehicle?.model || '',
          variant: vehicle?.variant || '',
          year: vehicle?.year || vehicle?.manufacturingYear || '',
          fuel: vehicle?.fuel || vehicle?.fuelType || '',
          odometer_km: vehicle?.odometer_km || vehicle?.kmDriven || 0,
          color: vehicle?.color || '',
          status: vehicle?.status || (sale ? 'Sold' : 'Available')
        },
        purchase: purchase ? {
          purchaseId: purchase.purchaseId,
          sellerName: purchase.sellerName,
          sellerPhone: purchase.sellerPhone,
          purchaseDate: purchase.purchaseDate,
          purchasePrice,
          challanStatus: purchase.challanStatus || 'None',
          pendingChallanAmount: purchase.pendingChallanAmount || 0,
          challanNumber: purchase.challanNumber || '',
          documentsReceived: purchase.documentsReceived || 'None',
          documentsPending: purchase.documentsPending || 'None',
          rcPhotoUrl: purchase.rcPhotoUrl || '',
          vehicleImages: purchase.vehicleImages || []
        } : null,
        preDeliveryRefurbishment: {
          totalJobs: preDeliveryJobsList.length,
          preDeliveryPartsCost,
          preDeliveryLabourCost,
          preDeliveryTotalCost,
          jobs: preDeliveryJobsList
        },
        rtoClearances: rtoRecords.map(r => ({
          serviceType: r.serviceType,
          applicationDate: r.applicationDate,
          serviceStatus: r.serviceStatus,
          challanNumber: r.challanNumber || '',
          govtFee: r.govtFee,
          agentName: r.agentName
        })),
        sale: sale ? {
          saleId: sale.saleId,
          invoiceNo: sale.invoiceNo,
          saleDate: sale.saleDate,
          deliveryDate: sale.deliveryDate || sale.saleDate,
          customerName: sale.customerName,
          customerPhone: sale.customerPhone,
          sellingPrice,
          warrantyPeriodDays: sale.warrantyPeriodDays || 30,
          isWarrantyActive,
          warrantyDaysRemaining,
          originalNetProfit,
          warrantyClaimsCost,
          adjustedNetProfit
        } : null,
        warrantyClaims: (sale?.warrantyClaims || []).concat(warrantyRepairs.map(w => ({
          claimId: w.repairId,
          complaintDate: w.repairDate,
          customerComplaint: w.repairDescription,
          technicianName: w.technicianName || w.mechanicName || 'Workshop',
          totalClaimCost: Number(w.totalRepairCost ?? w.actualCost ?? 0),
          partsReplaced: []
        }))),
        financialLandedSummary: {
          purchasePrice,
          preDeliveryRefurbishmentCost: preDeliveryTotalCost,
          totalLandedCost: purchasePrice + preDeliveryTotalCost,
          warrantyClaimsCost,
          spentWithWarranty: purchasePrice + preDeliveryTotalCost + warrantyClaimsCost,
          sellingPrice,
          originalNetProfit,
          warrantyClaimsCost,
          adjustedNetProfit
        }
      }
    });
  } catch (err) {
    console.error('getVehicleWorkProof error:', err);
    res.status(500).json({ error: err.message });
  }
};
