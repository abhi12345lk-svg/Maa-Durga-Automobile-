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
const financialService = require('../services/financialService');

const parseStart = (str) => {
  if (!str) return null;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
};

const parseEnd = (str) => {
  if (!str) return null;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(23, 59, 59, 999);
  return d;
};

const inDateRange = (val, startD, endD) => {
  if (!startD && !endD) return true;
  if (!val) return false;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return false;
  if (startD && d < startD) return false;
  if (endD && d > endD) return false;
  return true;
};

const matchesText = (val, query) => {
  if (!query || !query.trim()) return true;
  return (val || '').toLowerCase().includes(query.trim().toLowerCase());
};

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

    const startD = parseStart(startDate);
    const endD = parseEnd(endDate);

    let records = [];
    let summary = {};
    let extraMeta = null;

    switch (reportType.toLowerCase()) {
      // 1. Vehicle Purchase Report
      case 'purchases':
      case 'vehicle-purchase': {
        const filter = {};
        if (startD || endD) {
          filter.purchaseDate = {};
          if (startD) filter.purchaseDate.$gte = startD;
          if (endD) filter.purchaseDate.$lte = endD;
        }
        if (seller) filter.sellerName = new RegExp(seller.trim(), 'i');
        if (vehicle) {
          filter.$or = [
            { registrationNumber: new RegExp(vehicle.trim(), 'i') },
            { make: new RegExp(vehicle.trim(), 'i') },
            { model: new RegExp(vehicle.trim(), 'i') }
          ];
        }
        let rows = await VehiclePurchase.find(filter).sort({ purchaseDate: -1 }).lean();
        if (status && status !== 'ALL') {
          rows = rows.filter(r => {
            const bal = Math.max(0, Number(r.purchasePrice || 0) - Number(r.amountPaid || 0));
            if (status === 'Paid') return bal <= 0;
            if (status === 'Pending') return bal > 0;
            return (r.vehicleStatus || r.paymentStatus) === status;
          });
        }
        records = rows.map(r => ({
          purchaseId: r.purchaseId,
          vehicleName: `${r.make || ''} ${r.model || ''} ${r.variant || ''}`.trim() || r.vehicleName || 'Vehicle',
          registrationNumber: r.registrationNumber || 'N/A',
          sellerName: r.sellerName || 'Seller',
          sellerPhone: r.sellerPhone || '',
          purchaseDate: r.purchaseDate || r.createdAt,
          purchasePrice: Number(r.purchasePrice || r.totalCost || 0),
          amountPaid: Number(r.amountPaid || 0),
          balanceDue: Math.max(0, Number(r.purchasePrice || r.totalCost || 0) - Number(r.amountPaid || 0)),
          documentsStatus: r.documentsPending || 'All Verified'
        }));
        const totalPurchaseCost = records.reduce((s, p) => s + p.purchasePrice, 0);
        const totalPaid = records.reduce((s, p) => s + p.amountPaid, 0);
        summary = {
          totalUnits: records.length,
          totalPurchaseCost,
          totalPaid,
          pendingSettlement: Math.max(0, totalPurchaseCost - totalPaid)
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
        const rows = await Vehicle.find(filter).sort({ createdAt: -1 }).lean();
        const now = Date.now();
        records = rows
          .filter(v => inDateRange(v.purchaseDate || v.createdAt, startD, endD))
          .map(v => {
            const pCost = Number(v.purchasePrice || v.purchaseCost || 0);
            const rCost = Number(v.repairCost || 0);
            const rtoCost = Number(v.rtoExpenses || 0);
            const landed = Number(v.totalCost || (pCost + rCost + rtoCost) || pCost);
            const askPrice = Number(v.sellingPrice || v.price || Math.round(landed * 1.15));
            const refDate = new Date(v.purchaseDate || v.createdAt || now);
            const ageDays = Math.max(0, Math.floor((now - refDate.getTime()) / 86400000));
            return {
              vehicleId: v.vehicleId,
              registrationNumber: v.registrationNumber || 'N/A',
              vehicleName: `${v.make || ''} ${v.model || ''}`.trim() || 'Vehicle',
              year: v.year || v.manufacturingYear || '',
              purchaseDate: v.purchaseDate || v.createdAt,
              stockAgeDays: ageDays,
              purchaseCost: pCost,
              repairCost: rCost,
              landedCost: landed,
              askingPrice: askPrice,
              projectedMargin: askPrice - landed,
              status: v.status || 'Available'
            };
          });
        const totalLandedCost = records.reduce((s, v) => s + v.landedCost, 0);
        const totalProjectedRevenue = records.reduce((s, v) => s + v.askingPrice, 0);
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
        if (startD || endD) {
          filter.repairDate = {};
          if (startD) filter.repairDate.$gte = startD;
          if (endD) filter.repairDate.$lte = endD;
        }
        if (status && status !== 'ALL') {
          filter.repairStatus = status;
        } else {
          filter.repairStatus = { $ne: 'Cancelled' };
        }
        if (vehicle) filter.registrationNumber = new RegExp(vehicle.trim(), 'i');
        if (customer) filter.customerName = new RegExp(customer.trim(), 'i');
        records = await VehicleRepair.find(filter).sort({ repairDate: -1 }).lean();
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
        if (vehicle) {
          filter.$or = [
            { partName: new RegExp(vehicle.trim(), 'i') },
            { sku: new RegExp(vehicle.trim(), 'i') },
            { category: new RegExp(vehicle.trim(), 'i') }
          ];
        }
        let rows = await Part.find(filter).sort({ partName: 1 }).lean();
        let totalValuation = 0;
        let totalStockUnits = 0;
        let lowStockCount = 0;
        records = rows.map(p => {
          const qty = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
          const cost = Number(p.purchasePrice || p.unitCost || 0);
          const min = Number(p.minStock || 3);
          const val = qty * cost;
          const isLow = qty <= min;
          if (isLow) lowStockCount++;
          totalValuation += val;
          totalStockUnits += qty;
          return {
            partId: p.partId,
            sku: p.sku || p.partId,
            partName: p.partName,
            category: p.category || 'General',
            currentStock: qty,
            minStock: min,
            unitCost: cost,
            sellingPrice: Number(p.sellingPrice || 0),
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
        if (customer) {
          filter.$or = [
            { newOwnerName: new RegExp(customer.trim(), 'i') },
            { previousOwnerName: new RegExp(customer.trim(), 'i') }
          ];
        }
        const rows = await OwnershipTransfer.find(filter).sort({ applicationDate: -1 }).lean();
        records = rows
          .filter(t => inDateRange(t.applicationDate || t.createdAt, startD, endD))
          .map(t => ({
            transferId: t.transferId,
            vehicleName: t.vehicleName || 'Vehicle',
            registrationNumber: t.registrationNumber || 'N/A',
            previousOwner: t.previousOwnerName || t.sellerName || 'Showroom / Prev Owner',
            newBuyer: t.newOwnerName || t.buyerName || 'Customer',
            applicationDate: t.applicationDate || t.createdAt,
            formsReady: t.form29Status || t.documentsStatus || 'Form 29/30',
            transferStatus: t.transferStatus || 'Pending'
          }));
        const pendingCount = records.filter(t => t.transferStatus !== 'Completed').length;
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
        if (customer) filter.agentName = new RegExp(customer.trim(), 'i');
        const rows = await RtoRecord.find(filter).sort({ applicationDate: -1 }).lean();
        records = rows
          .filter(r => inDateRange(r.applicationDate || r.createdAt, startD, endD))
          .map(r => {
            const gFee = Number(r.govtFee || 0);
            const aFee = Number(r.amountPaidToAgent || 0);
            return {
              rtoId: r.rtoRecordId || r.rtoId,
              registrationNumber: r.registrationNumber || 'N/A',
              vehicleName: r.vehicleName || '',
              serviceType: r.serviceType || 'RTO Work',
              agentName: r.agentName || 'RTO Agent',
              applicationDate: r.applicationDate || r.createdAt,
              govtFee: gFee,
              agentFee: aFee,
              totalCost: gFee + aFee,
              serviceStatus: r.serviceStatus || 'Pending'
            };
          });
        const totalGovtFees = records.reduce((s, r) => s + r.govtFee, 0);
        const totalAgentFees = records.reduce((s, r) => s + r.agentFee, 0);
        summary = {
          totalApplications: records.length,
          totalGovtFees,
          totalAgentFees,
          totalRtoCost: totalGovtFees + totalAgentFees
        };
        break;
      }

      // 7. Finance Collection Report (Fixed fields: financeId, customer, p.date, EMI + Late Fee)
      case 'finance-collections':
      case 'finance': {
        const [accounts, loans] = await Promise.all([
          FinanceAccount.find({}),
          LoanRecord.find({})
        ]);
        await financialService.sweepGracePenalties([...accounts, ...loans]);

        const collectionRows = [];
        let totalOutstanding = 0;
        let totalLateFeesCharged = 0;

        accounts.forEach(acc => {
          const custName = acc.customer || acc.customerName || 'Customer';
          const matchesParty = matchesText(custName, customer) && (
            !vehicle || matchesText(acc.registrationNumber, vehicle) || matchesText(acc.vehicleName, vehicle)
          );
          if (matchesParty) {
            totalOutstanding += Number(acc.outstandingAmount || 0);
            totalLateFeesCharged += Number(acc.overdueCharges || 0);
          }

          (acc.paymentHistory || []).forEach(p => {
            const pDate = p.date || p.paymentDate || acc.createdAt;
            if (!inDateRange(pDate, startD, endD)) return;
            if (!matchesText(custName, customer)) return;
            if (vehicle && !matchesText(acc.registrationNumber, vehicle) && !matchesText(acc.vehicleName, vehicle)) return;

            const amt = Number(p.amount || 0);
            const latePaid = Number(p.overduePaidAmount || 0);
            collectionRows.push({
              accountRef: acc.financeId,
              sourceType: 'Vehicle Finance',
              customerName: custName,
              customerPhone: acc.customerPhone || '',
              vehicleName: acc.vehicleName || '',
              registrationNumber: acc.registrationNumber || 'N/A',
              receiptNo: p.receiptNo || p.paymentId || 'REC',
              paymentDate: pDate,
              amount: amt,
              lateFeePortion: latePaid,
              paymentMode: p.paymentMode || 'Cash',
              note: p.note || ''
            });
          });
        });

        loans.forEach(l => {
          const custName = l.customer || l.customerName || 'Customer';
          (l.paymentHistory || []).forEach(p => {
            const pDate = p.date || p.paymentDate || l.createdAt;
            if (!inDateRange(pDate, startD, endD)) return;
            if (!matchesText(custName, customer)) return;
            if (vehicle && !matchesText(l.registrationNumber, vehicle) && !matchesText(l.vehicleName, vehicle)) return;

            collectionRows.push({
              accountRef: l.loanId,
              sourceType: l.loanType || 'Cash Loan',
              customerName: custName,
              customerPhone: l.customerPhone || '',
              vehicleName: l.vehicleName || '',
              registrationNumber: l.registrationNumber || 'N/A',
              receiptNo: p.receiptNo || p.paymentId || 'REC',
              paymentDate: pDate,
              amount: Number(p.amount || 0),
              lateFeePortion: Number(p.overduePaidAmount || 0),
              paymentMode: p.paymentMode || 'Cash',
              note: p.note || ''
            });
          });
        });

        records = collectionRows.sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate));
        const totalCollected = records.reduce((s, r) => s + r.amount, 0);
        summary = {
          totalReceipts: records.length,
          totalCollected,
          totalLateFeesCharged,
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
        if (customer) {
          filter.$or = [
            { customer: new RegExp(customer.trim(), 'i') },
            { customerName: new RegExp(customer.trim(), 'i') }
          ];
        }
        if (vehicle) {
          filter.registrationNumber = new RegExp(vehicle.trim(), 'i');
        }
        const loans = await LoanRecord.find(filter).sort({ loanDate: -1, createdAt: -1 });
        await financialService.sweepGracePenalties(loans);

        records = loans
          .filter(l => inDateRange(l.loanDate || l.createdAt, startD, endD))
          .map(l => ({
            loanId: l.loanId,
            loanType: l.loanType || 'Cash Loan',
            disbursementMode: l.disbursementMode || 'Cash in Hand',
            customerName: l.customer || l.customerName || 'Customer',
            customerPhone: l.customerPhone || '',
            vehicleName: l.vehicleName || 'Vehicle',
            registrationNumber: l.registrationNumber || 'N/A',
            loanDate: l.loanDate || l.createdAt,
            cashDisbursed: Number(l.loanAmount || 0),
            processingFee: Number(l.processingFee || 0),
            totalInterestAmount: Number(l.totalInterestAmount || 0),
            totalPayable: Number(l.totalPayable || 0),
            emiAmount: Number(l.emiAmount || 0),
            totalPaid: Number(l.totalPaid || 0),
            overdueCharges: Number(l.overdueCharges || 0),
            outstandingAmount: Number(l.outstandingAmount || 0),
            accountClosedStatus: l.accountClosedStatus || 'Active'
          }));

        const totalDisbursed = records.reduce((s, l) => s + l.cashDisbursed, 0);
        const totalPaid = records.reduce((s, l) => s + l.totalPaid, 0);
        const totalOutstanding = records.reduce((s, l) => s + l.outstandingAmount, 0);
        summary = {
          totalLoans: records.length,
          totalDisbursed,
          totalPaid,
          totalOutstanding
        };
        break;
      }

      // 9. Customer Ledger Report
      case 'ledger':
      case 'customer-ledger': {
        const filter = {};
        if (customer) filter.customerName = new RegExp(customer.trim(), 'i');
        if (vehicle) filter.vehicleRegNo = new RegExp(vehicle.trim(), 'i');
        if (transactionType && transactionType !== 'ALL') filter.transactionType = transactionType;
        if (startD || endD) {
          filter.date = {};
          if (startD) filter.date.$gte = startD;
          if (endD) filter.date.$lte = endD;
        }
        records = await LedgerEntry.find(filter).sort({ date: -1, createdAt: -1 }).lean();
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

      // 10. EMI Due & Overdue Report (Fixed active queries & emiSchedule / graceDays / Late Fee)
      case 'emi-due':
      case 'emi-due-overdue': {
        const [accounts, loans] = await Promise.all([
          FinanceAccount.find({ accountClosedStatus: { $nin: ['Closed', 'Settled'] } }),
          LoanRecord.find({ accountClosedStatus: { $nin: ['Closed', 'Settled'] } })
        ]);
        await financialService.sweepGracePenalties([...accounts, ...loans]);

        const rows = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const pushScheduleRows = (sourceType, refId, acc, sched) => {
          const custName = acc.customer || acc.customerName || 'Customer';
          if (!matchesText(custName, customer)) return;
          if (vehicle && !matchesText(acc.registrationNumber, vehicle) && !matchesText(acc.vehicleName, vehicle)) return;

          const grace = Number(acc.graceDays || 7);
          const latePerMo = Number(acc.lateFeePerMonth ?? 200);

          (sched || []).forEach(inst => {
            if (inst.status === 'Paid') return;
            const dueD = new Date(inst.dueDate);
            if (!inDateRange(dueD, startD, endD)) return;

            const dueMid = new Date(dueD);
            dueMid.setHours(0, 0, 0, 0);
            const daysPastDue = Math.floor((today.getTime() - dueMid.getTime()) / 86400000);
            const isPastGrace = daysPastDue > grace;
            const isPastDue = daysPastDue > 0;
            const daysUntilDue = Math.ceil((dueMid.getTime() - today.getTime()) / 86400000);

            if (isPastDue || daysUntilDue <= 30) {
              const emiAmt = Number(inst.amount || inst.installmentAmount || 0);
              const paidAmt = Number(inst.paidAmount || 0);
              const unpaidBase = Math.max(0, emiAmt - paidAmt);
              const lateFeeDue = Math.max(0, Number(inst.penaltyApplied || 0) - Number(inst.penaltyPaid || 0));

              const rowStatus = isPastGrace ? 'OVERDUE (LATE FEE)' : (isPastDue ? 'IN GRACE PERIOD' : 'DUE SOON');
              if (status && status !== 'ALL') {
                if (status === 'OVERDUE' && !isPastDue) return;
                if (status === 'DUE_SOON' && isPastDue) return;
              }

              rows.push({
                sourceType,
                accountRef: refId,
                customerName: custName,
                customerPhone: acc.customerPhone || acc.customerMobile || '',
                vehicleName: acc.vehicleName || '',
                registrationNumber: acc.registrationNumber || 'N/A',
                emiNumber: inst.emiNumber || inst.installmentNo,
                dueDate: inst.dueDate,
                graceDays: grace,
                latePerMo,
                amount: emiAmt,
                paidAmount: paidAmt,
                lateFeeDue,
                dueBalance: unpaidBase + lateFeeDue,
                isOverdue: isPastDue,
                isPastGrace,
                daysPastDue: Math.max(0, daysPastDue),
                status: rowStatus
              });
            }
          });
        };

        accounts.forEach(acc => pushScheduleRows('Vehicle Finance', acc.financeId, acc, acc.emiSchedule));
        loans.forEach(l => pushScheduleRows(l.loanType || 'Cash Loan', l.loanId, l, l.emiSchedule));

        records = rows.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
        const overdueTotal = records.filter(r => r.isOverdue).reduce((s, r) => s + r.dueBalance, 0);
        const dueSoonTotal = records.filter(r => !r.isOverdue).reduce((s, r) => s + r.dueBalance, 0);
        const lateFeesPending = records.reduce((s, r) => s + r.lateFeeDue, 0);
        summary = {
          totalDueInstallments: records.length,
          overdueCount: records.filter(r => r.isOverdue).length,
          overdueTotal,
          dueSoonTotal,
          lateFeesPending
        };
        break;
      }

      // 11. Vehicle Sales Report
      case 'sales':
      case 'vehicle-sales': {
        const filter = {};
        if (customer) filter.customerName = new RegExp(customer.trim(), 'i');
        if (vehicle) {
          filter.$or = [
            { registrationNumber: new RegExp(vehicle.trim(), 'i') },
            { registrationNo: new RegExp(vehicle.trim(), 'i') },
            { vehicleName: new RegExp(vehicle.trim(), 'i') }
          ];
        }
        if (status && status !== 'ALL') filter.paymentStatus = status;

        const rows = await VehicleSale.find(filter).sort({ saleDate: -1, createdAt: -1 }).lean();
        records = rows
          .filter(s => inDateRange(s.saleDate || s.createdAt, startD, endD))
          .map(s => {
            const sp = Number(s.sellingPrice || s.totalAmount || 0);
            const paid = Number(s.paidAmount || s.downPayment || 0);
            const bal = Math.max(0, Number(s.balanceDue ?? (sp - paid)));
            return {
              invoiceNo: s.invoiceNo || s.saleId,
              saleId: s.saleId,
              saleDate: s.saleDate || s.createdAt,
              vehicleName: s.vehicleName || 'Vehicle',
              registrationNo: s.registrationNo || s.registrationNumber || 'N/A',
              customerName: s.customerName || 'Customer',
              customerPhone: s.customerPhone || '',
              sellingPrice: sp,
              paidAmount: paid,
              balanceDue: bal,
              netProfit: Number(s.adjustedNetProfit ?? s.netProfit ?? s.profit ?? 0),
              paymentMode: s.paymentMode || 'Cash',
              paymentStatus: bal <= 0 ? 'Paid' : (paid > 0 ? 'Partial' : 'Pending')
            };
          });

        const totalSalesRevenue = records.reduce((s, r) => s + r.sellingPrice, 0);
        const totalCollected = records.reduce((s, r) => s + r.paidAmount, 0);
        const totalReceivable = records.reduce((s, r) => s + r.balanceDue, 0);
        const totalProfit = records.reduce((s, r) => s + r.netProfit, 0);
        summary = {
          totalDeals: records.length,
          totalSalesRevenue,
          totalCollected,
          totalReceivable,
          totalProfit
        };
        break;
      }

      // 12. True Profit & Loss Audit (Vehicle Trading + Finance/Loan Interest & Fees - Showroom Operating Expenses)
      case 'profit-loss':
      case 'pnl':
      default: {
        const saleFilter = {};
        if (vehicle) {
          saleFilter.$or = [
            { registrationNumber: new RegExp(vehicle.trim(), 'i') },
            { registrationNo: new RegExp(vehicle.trim(), 'i') },
            { vehicleName: new RegExp(vehicle.trim(), 'i') }
          ];
        }
        if (customer) saleFilter.customerName = new RegExp(customer.trim(), 'i');

        const [sales, finances, loans, outPayments] = await Promise.all([
          VehicleSale.find(saleFilter).lean(),
          FinanceAccount.find({}).lean(),
          LoanRecord.find({}).lean(),
          Payment.find({ direction: 'OUT' }).lean()
        ]);

        const filteredSales = sales.filter(s => inDateRange(s.saleDate || s.createdAt, startD, endD));
        const pnlRows = filteredSales.map(s => {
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
          const margin = sp > 0 ? ((net / sp) * 100).toFixed(1) : '0.0';
          return {
            saleId: s.saleId,
            invoiceNo: s.invoiceNo || s.saleId,
            vehicleName: s.vehicleName || 'Vehicle',
            registrationNumber: s.registrationNo || s.registrationNumber || 'N/A',
            customerName: s.customerName || 'Customer',
            saleDate: s.saleDate || s.createdAt,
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
        const vehicleTradingProfit = records.reduce((s, r) => s + r.netProfit, 0);

        // Finance & Cash Loan Fee + Interest Income (in filtered date window)
        let financeProcAndInterest = 0;
        let lateFeeCharges = 0;
        finances.forEach(f => {
          if (!inDateRange(f.financeDate || f.createdAt, startD, endD)) return;
          if (!matchesText(f.customer || f.customerName, customer)) return;
          if (vehicle && !matchesText(f.registrationNumber, vehicle) && !matchesText(f.vehicleName, vehicle)) return;
          const rebate = Number(f.foreclosureRebate || 0);
          const netInt = Math.max(0, Number(f.totalInterestAmount || 0) - rebate);
          financeProcAndInterest += Number(f.processingFee || 0) + netInt;
          lateFeeCharges += Number(f.overdueCharges || 0);
        });
        loans.forEach(l => {
          if (!inDateRange(l.loanDate || l.createdAt, startD, endD)) return;
          if (!matchesText(l.customer || l.customerName, customer)) return;
          if (vehicle && !matchesText(l.registrationNumber, vehicle) && !matchesText(l.vehicleName, vehicle)) return;
          const rebate = Number(l.foreclosureRebate || 0);
          const netInt = Math.max(0, Number(l.totalInterestAmount || 0) - rebate);
          financeProcAndInterest += Number(l.processingFee || 0) + netInt;
          lateFeeCharges += Number(l.overdueCharges || 0);
        });

        // Showroom Operating Expenses from Module 5 Cashbook Outflows (excluding vehicle purchase & loan principal disbursements)
        const OPERATING_EXPENSE_CATS = [
          'SHOWROOM_EXPENSE', 'SALARY', 'RENT', 'FUEL', 'TEA_SNACKS',
          'OFFICE_EXPENSE', 'RTO_EXPENSE', 'WORKSHOP_LABOUR', 'SPARE_PARTS'
        ];
        const operatingExpenses = outPayments
          .filter(p => OPERATING_EXPENSE_CATS.includes(p.category) && inDateRange(p.paymentDate || p.createdAt, startD, endD))
          .reduce((s, p) => s + Number(p.amount || 0), 0);

        const totalFinanceIncome = financeProcAndInterest + lateFeeCharges;
        const trueNetShowroomProfit = vehicleTradingProfit + totalFinanceIncome - operatingExpenses;

        extraMeta = {
          vehicleTradingProfit,
          financeProcAndInterest,
          lateFeeCharges,
          totalFinanceIncome,
          operatingExpenses,
          trueNetShowroomProfit,
          totalGrossRevenue,
          totalLandedCost
        };

        summary = {
          vehicleTradingProfit,
          financeAndLateIncome: totalFinanceIncome,
          operatingExpenses,
          trueNetShowroomProfit
        };
        break;
      }
    }

    res.json({
      success: true,
      reportType,
      summary,
      extraMeta,
      count: records.length,
      data: records
    });
  } catch (err) {
    console.error('getReportData error:', err);
    res.status(500).json({ error: err.message });
  }
};
