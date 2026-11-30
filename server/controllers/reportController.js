const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleSale = require('../models/VehicleSale');
const VehicleRepair = require('../models/VehicleRepair');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const LedgerEntry = require('../models/LedgerEntry');
const Part = require('../models/Part');
const Payment = require('../models/Payment');
const Expense = require('../models/Expense');

// @desc Unified 12 Business Reports Engine
exports.getReportData = async (req, res) => {
  try {
    const { 
      reportType = 'sales', 
      startDate, 
      endDate, 
      vehicle, 
      customer, 
      seller, 
      status, 
      transactionType 
    } = req.query;

    let records = [];
    let summary = {};

    switch (reportType.toLowerCase()) {
      // 1. Vehicle Purchase Report
      case 'purchases':
      case 'vehicle-purchase': {
        const filter = {};
        if (startDate || endDate) {
          filter.purchaseDate = {};
          if (startDate) filter.purchaseDate.$gte = new Date(startDate);
          if (endDate) filter.purchaseDate.$lte = new Date(endDate);
        }
        if (seller) filter.sellerName = new RegExp(seller.trim(), 'i');
        if (vehicle) {
          filter.$or = [
            { registrationNumber: new RegExp(vehicle.trim(), 'i') },
            { model: new RegExp(vehicle.trim(), 'i') }
          ];
        }
        records = await VehiclePurchase.find(filter).sort({ purchaseDate: -1 });
        const totalPurchaseCost = records.reduce((s, p) => s + Number(p.purchasePrice || p.totalCost || 0), 0);
        const totalPaid = records.reduce((s, p) => s + Number(p.amountPaid || 0), 0);
        summary = {
          totalUnits: records.length,
          totalPurchaseCost,
          totalPaid,
          pendingSettlement: totalPurchaseCost - totalPaid
        };
        break;
      }

      // 2. Vehicle Inventory Report
      case 'inventory':
      case 'vehicle-inventory': {
        const filter = {};
        if (status && status !== 'ALL') filter.status = status;
        else filter.status = { $ne: 'Sold' };
        if (vehicle) {
          filter.$or = [
            { registrationNumber: new RegExp(vehicle.trim(), 'i') },
            { make: new RegExp(vehicle.trim(), 'i') },
            { model: new RegExp(vehicle.trim(), 'i') }
          ];
        }
        records = await Vehicle.find(filter).sort({ createdAt: -1 });
        const totalLandedCost = records.reduce((s, v) => s + Number(v.totalCost || v.purchaseCost || 0), 0);
        const totalProjectedRevenue = records.reduce((s, v) => s + Number(v.sellingPrice || v.price || (Number(v.totalCost || 0) * 1.15)), 0);
        summary = {
          totalVehicles: records.length,
          totalLandedCost,
          totalProjectedRevenue,
          projectedMargin: totalProjectedRevenue - totalLandedCost
        };
        break;
      }

      // 3. Vehicle Repair Report
      case 'repairs':
      case 'vehicle-repair': {
        const filter = {};
        if (startDate || endDate) {
          filter.repairDate = {};
          if (startDate) filter.repairDate.$gte = new Date(startDate);
          if (endDate) filter.repairDate.$lte = new Date(endDate);
        }
        if (status) {
          if (status !== 'ALL') filter.repairStatus = status;
        } else {
          // Default repairs view excludes Cancelled Job Cards so cancelled jobs do not inflate repair costs
          filter.repairStatus = { $ne: 'Cancelled' };
        }
        if (vehicle) filter.registrationNumber = new RegExp(vehicle.trim(), 'i');
        records = await VehicleRepair.find(filter).sort({ repairDate: -1 });
        const totalSparesCost = records.reduce((s, r) => s + Number(r.partsCost || 0), 0);
        const totalLabourCharges = records.reduce((s, r) => s + Number(r.labourCharges || 0), 0);
        const totalRepairCost = records.reduce((s, r) => s + Number(r.totalRepairCost || 0), 0);
        summary = {
          totalJobs: records.length,
          totalSparesCost,
          totalLabourCharges,
          totalRepairCost
        };
        break;
      }

      // 4. Spare Parts Stock Report
      case 'parts-stock':
      case 'spare-parts': {
        const filter = {};
        if (status === 'LOW_STOCK') {
          // Filter dynamically
        }
        records = await Part.find(filter).sort({ partName: 1 });
        let totalValuation = 0;
        let totalStockUnits = 0;
        let lowStockCount = 0;
        records = records.map(p => {
          const qty = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
          const cost = Number(p.purchasePrice || p.unitCost || 0);
          const min = Number(p.minStock || 3);
          const val = qty * cost;
          totalValuation += val;
          totalStockUnits += qty;
          const isLow = qty <= min;
          if (isLow) lowStockCount++;
          return {
            ...p.toObject(),
            currentStock: qty,
            unitCost: cost,
            stockValuation: val,
            isLowStock: isLow
          };
        });
        if (status === 'LOW_STOCK') {
          records = records.filter(p => p.isLowStock);
        }
        summary = {
          totalSKUs: records.length,
          totalStockUnits,
          totalValuation,
          lowStockCount
        };
        break;
      }

      // 5. Ownership Transfer Report
      case 'transfers':
      case 'ownership-transfer': {
        const filter = {};
        if (status && status !== 'ALL') filter.transferStatus = status;
        if (vehicle) filter.registrationNumber = new RegExp(vehicle.trim(), 'i');
        records = await OwnershipTransfer.find(filter).sort({ applicationDate: -1 });
        const pendingCount = records.filter(t => t.transferStatus === 'Pending' || t.transferStatus === 'In Process').length;
        const completedCount = records.filter(t => t.transferStatus === 'Completed').length;
        summary = {
          totalTransfers: records.length,
          pendingTransfers: pendingCount,
          completedTransfers: completedCount
        };
        break;
      }

      // 6. RTO Work Report
      case 'rto':
      case 'rto-work': {
        const filter = {};
        if (status && status !== 'ALL') filter.serviceStatus = status;
        if (vehicle) filter.registrationNumber = new RegExp(vehicle.trim(), 'i');
        records = await RtoRecord.find(filter).sort({ applicationDate: -1 });
        const totalGovtFees = records.reduce((s, r) => s + Number(r.govtFee || 0), 0);
        const totalAgentFees = records.reduce((s, r) => s + Number(r.amountPaidToAgent || 0), 0);
        summary = {
          totalApplications: records.length,
          totalGovtFees,
          totalAgentFees,
          totalRtoCost: totalGovtFees + totalAgentFees
        };
        break;
      }

      // 7. Finance Collection Report
      case 'finance-collections':
      case 'finance': {
        const accounts = await FinanceAccount.find();
        const collectionRows = [];
        let totalCollected = 0;
        let totalOutstanding = 0;

        accounts.forEach(acc => {
          totalOutstanding += Number(acc.outstandingAmount || 0);
          (acc.paymentHistory || []).forEach(p => {
            const amt = Number(p.amount || 0);
            totalCollected += amt;
            collectionRows.push({
              accountNumber: acc.accountNumber,
              customerName: acc.customerName,
              registrationNumber: acc.registrationNumber,
              amount: amt,
              paymentMode: p.paymentMode || 'Cash',
              paymentDate: p.paymentDate,
              receiptNo: p.receiptNo || 'REC',
              type: 'Finance EMI'
            });
          });
        });

        records = collectionRows.sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate));
        summary = {
          totalCollectionsCount: records.length,
          totalCollected,
          totalOutstanding
        };
        break;
      }

      // 8. Refinance & Cash Loan Report
      case 'loans':
      case 'loan-report': {
        const filter = {};
        if (status && status !== 'ALL') filter.accountClosedStatus = status;
        if (transactionType && transactionType !== 'ALL') filter.loanType = transactionType;
        records = await LoanRecord.find(filter).sort({ createdAt: -1 });
        const totalDisbursed = records.reduce((s, l) => s + Number(l.loanAmount || 0), 0);
        const totalOutstanding = records.reduce((s, l) => s + Number(l.outstandingAmount || 0), 0);
        const totalPaid = records.reduce((s, l) => s + Number(l.totalPaid || 0), 0);
        summary = {
          totalLoans: records.length,
          totalDisbursed,
          totalOutstanding,
          totalPaid
        };
        break;
      }

      // 9. Customer Ledger Report
      case 'ledger':
      case 'customer-ledger': {
        const filter = {};
        if (customer) filter.customerName = new RegExp(customer.trim(), 'i');
        if (transactionType && transactionType !== 'ALL') filter.transactionType = transactionType;
        records = await LedgerEntry.find(filter).sort({ date: -1 });
        const totalDebits = records.reduce((s, e) => s + Number(e.debitAmount || 0), 0);
        const totalCredits = records.reduce((s, e) => s + Number(e.creditAmount || 0), 0);
        summary = {
          totalEntries: records.length,
          totalDebits,
          totalCredits,
          netReceivable: totalDebits - totalCredits
        };
        break;
      }

      // 10. EMI Due & Overdue Report
      case 'emi-due':
      case 'emi-due-overdue': {
        const accounts = await FinanceAccount.find({ isAccountClosed: false });
        const loans = await LoanRecord.find({ accountClosedStatus: 'Active' });
        const rows = [];
        const today = new Date();

        accounts.forEach(acc => {
          (acc.installments || []).forEach(inst => {
            if (inst.status !== 'Paid') {
              const dueD = new Date(inst.dueDate);
              const isPastDue = dueD < today;
              const dueDays = Math.ceil((dueD - today) / (1000 * 60 * 60 * 24));
              if (isPastDue || dueDays <= 15) {
                rows.push({
                  sourceType: 'Institutional Finance',
                  accountRef: acc.accountNumber,
                  customerName: acc.customerName,
                  customerPhone: acc.customerMobile,
                  registrationNumber: acc.registrationNumber,
                  installmentNo: inst.installmentNo,
                  dueDate: inst.dueDate,
                  amount: inst.installmentAmount,
                  paidAmount: inst.paidAmount || 0,
                  dueBalance: inst.installmentAmount - (inst.paidAmount || 0),
                  isOverdue: isPastDue,
                  status: isPastDue ? 'OVERDUE' : 'DUE SOON'
                });
              }
            }
          });
        });

        loans.forEach(l => {
          (l.emiSchedule || []).forEach(inst => {
            if (inst.status !== 'Paid') {
              const dueD = new Date(inst.dueDate);
              const isPastDue = dueD < today;
              const dueDays = Math.ceil((dueD - today) / (1000 * 60 * 60 * 24));
              if (isPastDue || dueDays <= 15) {
                rows.push({
                  sourceType: l.loanType,
                  accountRef: l.loanId,
                  customerName: l.customer || l.customerName,
                  customerPhone: l.customerPhone,
                  registrationNumber: l.registrationNumber,
                  installmentNo: inst.installmentNo,
                  dueDate: inst.dueDate,
                  amount: inst.installmentAmount,
                  paidAmount: inst.paidAmount || 0,
                  dueBalance: inst.installmentAmount - (inst.paidAmount || 0),
                  isOverdue: isPastDue,
                  status: isPastDue ? 'OVERDUE' : 'DUE SOON'
                });
              }
            }
          });
        });

        records = rows.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
        const overdueTotal = records.filter(r => r.isOverdue).reduce((s, r) => s + r.dueBalance, 0);
        const dueSoonTotal = records.filter(r => !r.isOverdue).reduce((s, r) => s + r.dueBalance, 0);
        summary = {
          totalDueInstallments: records.length,
          overdueCount: records.filter(r => r.isOverdue).length,
          overdueTotal,
          dueSoonTotal
        };
        break;
      }

      // 11. Vehicle Sales Report
      case 'sales':
      case 'vehicle-sales': {
        const filter = {};
        if (startDate || endDate) {
          filter.saleDate = {};
          if (startDate) filter.saleDate.$gte = startDate;
          if (endDate) filter.saleDate.$lte = endDate;
        }
        if (customer) filter.customerName = new RegExp(customer.trim(), 'i');
        if (vehicle) {
          filter.$or = [
            { registrationNumber: new RegExp(vehicle.trim(), 'i') },
            { registrationNo: new RegExp(vehicle.trim(), 'i') },
            { vehicleName: new RegExp(vehicle.trim(), 'i') }
          ];
        }
        records = await VehicleSale.find(filter).sort({ createdAt: -1 });
        const totalSalesRevenue = records.reduce((s, r) => s + Number(r.sellingPrice || r.totalAmount || 0), 0);
        const totalInvestmentCost = records.reduce((s, r) => s + Number(r.totalInvestment || r.totalCost || 0), 0);
        const totalProfit = records.reduce((s, r) => s + Number(r.netProfit !== undefined ? r.netProfit : (r.profit || 0)), 0);
        const totalCollected = records.reduce((s, r) => s + Number(r.paidAmount || 0), 0);
        summary = {
          totalDeals: records.length,
          totalSalesRevenue,
          totalInvestmentCost,
          totalProfit,
          totalCollected,
          totalReceivable: totalSalesRevenue - totalCollected
        };
        break;
      }

      // 12. Profit & Loss Report
      case 'profit-loss':
      case 'pnl':
      default: {
        const filter = {};
        if (startDate || endDate) {
          filter.saleDate = {};
          if (startDate) filter.saleDate.$gte = startDate;
          if (endDate) filter.saleDate.$lte = endDate;
        }
        if (vehicle) {
          filter.$or = [
            { registrationNumber: new RegExp(vehicle.trim(), 'i') },
            { registrationNo: new RegExp(vehicle.trim(), 'i') },
            { vehicleName: new RegExp(vehicle.trim(), 'i') }
          ];
        }
        if (customer) filter.customerName = new RegExp(customer.trim(), 'i');

        const sales = await VehicleSale.find(filter).lean();
        const pnlRows = sales.map(s => {
          const sp = Number(s.sellingPrice || s.totalAmount || s.price || 0);
          const pPrice = Number(s.purchasePrice || 0);
          const rep = Number(s.repairCost || 0);
          const rto = Number(s.rtoExpenses || 0);
          const other = Number(s.otherExpenses || 0);
          const totalInv = Number(s.totalInvestment || s.totalCost || (pPrice + rep + rto + other));
          const baseNet = Number(
            s.netProfit !== undefined && s.netProfit !== null
              ? s.netProfit
              : (s.profit !== undefined && s.profit !== null ? s.profit : (sp - totalInv))
          );
          const net = Number(
            s.adjustedNetProfit !== undefined && s.adjustedNetProfit !== null
              ? s.adjustedNetProfit
              : (baseNet - Number(s.warrantyClaimsCost || 0))
          );
          const margin = sp > 0 ? ((net / sp) * 100).toFixed(1) : 0;
          return {
            saleId: s.saleId,
            invoiceNo: s.invoiceNo,
            vehicleName: s.vehicleName,
            registrationNumber: s.registrationNumber || s.registrationNo,
            customerName: s.customerName,
            saleDate: s.saleDate,
            purchasePrice: pPrice,
            repairCost: rep,
            rtoExpenses: rto,
            otherExpenses: other,
            totalInvestment: totalInv,
            sellingPrice: sp,
            netProfit: net,
            marginPercent: margin,
            isProfit: net >= 0
          };
        });

        records = pnlRows.sort((a, b) => new Date(b.saleDate) - new Date(a.saleDate));
        const totalGrossRevenue = records.reduce((s, r) => s + r.sellingPrice, 0);
        const totalLandedCost = records.reduce((s, r) => s + r.totalInvestment, 0);
        const totalNetProfit = records.reduce((s, r) => s + r.netProfit, 0);
        summary = {
          totalDealsAnalyzed: records.length,
          totalGrossRevenue,
          totalLandedCost,
          totalNetProfit,
          overallMarginPercentage: totalGrossRevenue > 0 ? ((totalNetProfit / totalGrossRevenue) * 100).toFixed(2) : 0
        };
        break;
      }
    }

    res.json({
      success: true,
      reportType,
      summary,
      count: records.length,
      data: records
    });
  } catch (err) {
    console.error('getReportData error:', err);
    res.status(500).json({ error: err.message });
  }
};
