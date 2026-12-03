const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleSale = require('../models/VehicleSale');
const VehicleRepair = require('../models/VehicleRepair');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const Part = require('../models/Part');
const Customer = require('../models/Customer');
const Payment = require('../models/Payment');
const Expense = require('../models/Expense');

// @desc Get real-time comprehensive Dashboard KPIs from actual MongoDB database records
exports.getDashboardStats = async (req, res) => {
  try {
    // 1. Vehicle Counts
    const totalVehicles = await Vehicle.countDocuments();
    const purchasedVehicles = await VehiclePurchase.countDocuments();
    const availableVehicles = await Vehicle.countDocuments({
      status: { $regex: /^available$/i }
    });
    const soldVehicles = await Vehicle.countDocuments({
      status: { $regex: /^sold$/i }
    });

    // 2. Sales & Investments Real Stats
    const salesRecords = await VehicleSale.find();
    let totalSales = 0;
    let totalSalesInvestment = 0;
    let totalProfitLoss = 0;

    salesRecords.forEach(s => {
      const sp = Number(s.sellingPrice || s.totalAmount || s.price || 0);
      const inv = Number(s.totalInvestment || s.totalCost || 0);
      const prof = Number(s.netProfit !== undefined ? s.netProfit : (s.profit !== undefined ? s.profit : (sp - inv)));
      
      totalSales += sp;
      totalSalesInvestment += inv;
      totalProfitLoss += prof;
    });

    // Unsold Fleet Capital Investment
    const activeFleet = await Vehicle.find({ status: { $ne: 'Sold' } });
    const fleetCapital = activeFleet.reduce((sum, v) => sum + (Number(v.totalCost || v.purchaseCost || 0)), 0);
    const totalInvestment = totalSalesInvestment + fleetCapital;

    // 3. Total Repair Expenses (sum of all workshop jobs)
    const allRepairs = await VehicleRepair.find();
    const totalRepairExpenses = allRepairs.reduce((sum, r) => sum + Number(r.totalRepairCost || 0), 0);

    // 4. Pending Transfers & RTO
    const pendingOwnershipTransfers = await OwnershipTransfer.countDocuments({
      transferStatus: { $in: ['Pending', 'In Process'] }
    });
    const pendingRtoWork = await RtoRecord.countDocuments({
      serviceStatus: { $in: ['Pending', 'In Process'] }
    });

    // 5. Finance & EMI Metrics
    const allFinanceAccounts = await FinanceAccount.find();
    const allLoanRecords = await LoanRecord.find();

    let emiCollections = 0;
    let emiOutstanding = 0;
    let overdueAccounts = 0;
    let bouncedAccounts = 0;
    let bouncedEmiCount = 0;

    allFinanceAccounts.forEach(acc => {
      emiOutstanding += Number(acc.outstandingAmount || 0);
      // Collections
      (acc.paymentHistory || []).forEach(p => {
        emiCollections += Number(p.amount || 0);
      });
      const sched = (acc.emiSchedule && acc.emiSchedule.length) ? acc.emiSchedule : (acc.installments || []);
      const hasBounced = sched.some(i => i.status === 'Bounced');
      const bouncedInSched = sched.filter(i => i.status === 'Bounced').length;
      if (hasBounced) {
        bouncedAccounts++;
        bouncedEmiCount += bouncedInSched;
      }
      if (acc.overdueCharges > 0 || acc.vehicleSeizedStatus !== 'Normal' || sched.some(i => i.status === 'Overdue') || hasBounced) {
        overdueAccounts++;
      }
    });

    allLoanRecords.forEach(l => {
      emiOutstanding += Number(l.outstandingAmount || 0);
      emiCollections += Number(l.totalPaid || 0);
      const sched = (l.emiSchedule && l.emiSchedule.length) ? l.emiSchedule : (l.installments || []);
      const hasBounced = sched.some(i => i.status === 'Bounced');
      const bouncedInSched = sched.filter(i => i.status === 'Bounced').length;
      if (hasBounced) {
        bouncedAccounts++;
        bouncedEmiCount += bouncedInSched;
      }
      if (l.overdueCharges > 0 || sched.some(i => i.status === 'Overdue') || hasBounced) {
        overdueAccounts++;
      }
    });

    // 6. Active & Closed Loans
    const activeLoans = await LoanRecord.countDocuments({ accountClosedStatus: 'Active' });
    const closedLoans = await LoanRecord.countDocuments({ accountClosedStatus: 'Closed' });

    // 7. Auto Parts & Low Stock Alert
    const allParts = await Part.find();
    let lowStockItems = 0;
    let partsValuation = 0;
    allParts.forEach(p => {
      const qty = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
      const cost = Number(p.purchasePrice || p.unitCost || 0);
      const min = Number(p.minStock || 3);
      partsValuation += qty * cost;
      if (qty <= min) lowStockItems++;
    });

    // 8. Cashbook Liquidity
    const allPayments = await Payment.find();
    let totalMoneyIn = 0;
    let totalMoneyOut = 0;
    allPayments.forEach(p => {
      const amt = Number(p.amount || 0);
      if (p.direction === 'IN') totalMoneyIn += amt;
      else totalMoneyOut += amt;
    });

    // 9. Recent Feeds
    const recentPurchases = await VehiclePurchase.find().sort({ createdAt: -1 }).limit(5);
    const recentSales = await VehicleSale.find().sort({ createdAt: -1 }).limit(5);
    const recentRepairs = await VehicleRepair.find().sort({ createdAt: -1 }).limit(5);

    // 10. Operational Alerts: PUC & Tax Expiry Alerts + 1-Month Warranty Watchlist
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const activeWarrantySales = await VehicleSale.find({
      $or: [
        { saleDate: { $gte: thirtyDaysAgo } },
        { createdAt: { $gte: thirtyDaysAgo } }
      ]
    }).sort({ createdAt: -1 });

    const formattedWarrantyWatchlist = activeWarrantySales.map(s => {
      const saleDate = new Date(s.saleDate || s.createdAt || now);
      const warrantyDays = Number(s.warrantyPeriodDays || 30);
      const expiryDate = new Date(saleDate.getTime() + warrantyDays * 24 * 60 * 60 * 1000);
      const daysRemaining = Math.max(0, Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24)));
      return {
        saleId: s.saleId,
        invoiceNo: s.invoiceNo,
        vehicleName: s.vehicleName,
        registrationNumber: s.registrationNumber,
        customerName: s.customerName,
        customerPhone: s.customerPhone,
        saleDate,
        warrantyPeriodDays: warrantyDays,
        daysRemaining,
        isWarrantyActive: daysRemaining > 0,
        claimsCount: (s.warrantyClaims || []).length,
        claimsCost: Number(s.warrantyClaimsCost || 0)
      };
    });

    // Pending PUC & Road Tax service records in RTO
    const pendingPucTaxRecords = await RtoRecord.find({
      serviceType: { $in: ['PUC', 'Tax / Road Tax', 'Fitness Renewal'] },
      serviceStatus: { $in: ['Pending', 'In Process'] }
    }).sort({ applicationDate: -1 }).limit(10);

    const { fleetPucAlerts } = require('../services/pucService');
    const certificateAlerts = await fleetPucAlerts();
    const formattedPucAlerts = [
      ...certificateAlerts,
      ...pendingPucTaxRecords.map(r => ({
      rtoRecordId: r.rtoRecordId,
      serviceType: r.serviceType,
      registrationNumber: r.registrationNumber,
      vehicleName: r.vehicleName,
      agentName: r.agentName,
      serviceStatus: r.serviceStatus,
      applicationDate: r.applicationDate,
      daysPending: Math.max(0, Math.ceil((now - new Date(r.applicationDate || now)) / (1000 * 60 * 60 * 24))),
      kind: 'pending'
    }))
    ];

    res.json({
      success: true,
      data: {
        // Step 4 Required Core 16 Statistics
        totalVehicles,
        purchasedVehicles,
        availableVehicles,
        soldVehicles,
        totalInvestment,
        totalRepairExpenses,
        totalSales,
        totalProfitLoss,
        pendingOwnershipTransfers,
        pendingRtoWork,
        emiCollections,
        emiOutstanding,
        overdueAccounts,
        bouncedAccounts,
        bouncedEmiCount,
        activeLoans,
        closedLoans,
        lowStockItems,

        // Supporting Aggregations
        cashbook: {
          totalMoneyIn,
          totalMoneyOut,
          netPosition: totalMoneyIn - totalMoneyOut
        },
        parts: {
          totalSkus: allParts.length,
          valuation: partsValuation
        },
        recent: {
          purchases: recentPurchases,
          sales: recentSales,
          repairs: recentRepairs
        },
        alerts: {
          activeWarrantyWatchlist: formattedWarrantyWatchlist,
          pucAndTaxAlerts: formattedPucAlerts
        }
      }
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: err.message });
  }
};
