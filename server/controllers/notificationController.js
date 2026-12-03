const VehiclePurchase = require('../models/VehiclePurchase');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const financialService = require('../services/financialService');
const { fleetPucAlerts } = require('../services/pucService');
const Part = require('../models/Part');
const VehicleSale = require('../models/VehicleSale');

// @desc Get real-time operational notifications and alerts across all dealership modules
exports.getNotifications = async (req, res) => {
  try {
    const alerts = [];
    const today = new Date();

    // 1. Pending Documents from Purchases
    const purchasesWithPendingDocs = await VehiclePurchase.find({
      documentsPending: { $exists: true, $nin: ['', 'None', 'NONE', 'none', null] }
    }).limit(10);

    purchasesWithPendingDocs.forEach(p => {
      alerts.push({
        id: `doc-${p._id}`,
        type: 'PENDING_DOCUMENTS',
        title: `Pending Docs: ${p.registrationNumber}`,
        desc: `${p.documentsPending} pending from seller ${p.sellerName}`,
        severity: 'warning',
        tab: 'purchases',
        date: p.purchaseDate
      });
    });

    // 2. Ownership Transfers Pending
    const pendingTransfers = await OwnershipTransfer.find({
      transferStatus: { $in: ['Pending', 'In Process'] }
    }).limit(10);

    pendingTransfers.forEach(t => {
      alerts.push({
        id: `trans-${t._id}`,
        type: 'OWNERSHIP_TRANSFER',
        title: `Transfer in Process: ${t.registrationNumber}`,
        desc: `Buyer: ${t.newOwnerName} · Status: ${t.transferStatus}`,
        severity: 'info',
        tab: 'transfers',
        date: t.applicationDate
      });
    });

    // 3. RTO Applications Pending
    const pendingRto = await RtoRecord.find({
      serviceStatus: { $in: ['Pending', 'In Process'] }
    }).limit(10);

    const pucAlerts = await fleetPucAlerts();
    pucAlerts.slice(0, 10).forEach((alert) => {
      alerts.push({
        id: `puc-${alert.registrationNumber}`,
        type: alert.kind === 'expired' ? 'PUC_EXPIRED' : 'PUC_MISSING',
        title: alert.kind === 'expired' ? `PUC expired: ${alert.registrationNumber}` : `PUC missing: ${alert.registrationNumber}`,
        desc: alert.detail,
        severity: 'critical',
        tab: 'rto',
        date: new Date()
      });
    });

    pendingRto.forEach(r => {
      alerts.push({
        id: `rto-${r._id}`,
        type: 'RTO_APPLICATION',
        title: `RTO ${r.serviceType}: ${r.registrationNumber}`,
        desc: `Status: ${r.serviceStatus} · Assigned to ${r.agentName || 'Agent'}`,
        severity: 'warning',
        tab: 'rto',
        date: r.applicationDate
      });
    });

    // 4. EMI grace has ended: overdue plus the penalty already written on the account
    const activeFinance = await FinanceAccount.find({ accountClosedStatus: { $nin: ['Closed', 'Settled'] } }).limit(100);
    const activeLoans = await LoanRecord.find({ accountClosedStatus: { $nin: ['Closed', 'Settled'] } }).limit(100);
    await financialService.sweepGracePenalties(activeFinance);
    await financialService.sweepGracePenalties(activeLoans);

    const pushEmiAlerts = (rows, tab) => {
      rows.forEach((acc) => {
        const name = acc.customerName || acc.customer;
        (acc.emiSchedule || []).forEach((inst) => {
          if (inst.status === 'Paid') return;
          const dueD = new Date(inst.dueDate);
          const dueDays = Math.ceil((dueD - today) / 86400000);
          const dueAmt = Number(inst.amount || inst.installmentAmount || 0) - Number(inst.paidAmount || 0);
          const instNo = inst.emiNumber || inst.installmentNo;

          if (inst.status === 'Overdue' || Number(inst.penaltyApplied) > 0) {
            alerts.push({
              id: `ovd-${acc._id}-${instNo}`,
              type: 'EMI_OVERDUE',
              title: `Penalty added: ${name}`,
              desc: `EMI #${instNo} for ${acc.registrationNumber} crossed the ${acc.graceDays || 30}-day grace. Penalty ₹${Number(inst.penaltyApplied || 0).toLocaleString('en-IN')} is on the account.`,
              severity: 'critical',
              tab,
              date: inst.dueDate
            });
          } else if (dueDays >= 0 && dueDays <= 7) {
            alerts.push({
              id: `due-${acc._id}-${instNo}`,
              type: 'EMI_DUE',
              title: `EMI Due in ${dueDays} days: ${name}`,
              desc: `₹${dueAmt.toLocaleString('en-IN')} due on ${dueD.toLocaleDateString('en-IN')}`,
              severity: 'warning',
              tab,
              date: inst.dueDate
            });
          }
        });
      });
    };
    pushEmiAlerts(activeFinance, 'finance-accounts');
    pushEmiAlerts(activeLoans, 'loans');

    // 6. Low Stock Spare Parts
    const lowParts = await Part.find().limit(50);
    lowParts.forEach(p => {
      const qty = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
      const min = Number(p.minStock || 3);
      if (qty <= min) {
        alerts.push({
          id: `stock-${p._id}`,
          type: 'LOW_STOCK',
          title: `Low Stock: ${p.partName}`,
          desc: `Only ${qty} units remaining (Min required: ${min})`,
          severity: 'warning',
          tab: 'parts',
          date: new Date()
        });
      }
    });

    // 7. Pending Payments (Sales Deals with Balance Due)
    const unpaidSales = await VehicleSale.find({
      balanceDue: { $gt: 1 }
    }).limit(10);

    unpaidSales.forEach(s => {
      alerts.push({
        id: `sale-${s._id}`,
        type: 'PENDING_PAYMENT',
        title: `Payment Due: ${s.customerName}`,
        desc: `₹${Number(s.balanceDue).toLocaleString('en-IN')} uncollected for Invoice #${s.invoiceNo} (${s.registrationNumber || s.registrationNo || 'Vehicle'})`,
        severity: 'critical',
        tab: 'collections',
        date: s.saleDate
      });
    });

    res.json({
      success: true,
      totalAlerts: alerts.length,
      categories: {
        pendingDocuments: alerts.filter(a => a.type === 'PENDING_DOCUMENTS').length,
        ownershipTransfers: alerts.filter(a => a.type === 'OWNERSHIP_TRANSFER').length,
        rtoApplications: alerts.filter(a => a.type === 'RTO_APPLICATION').length,
        emiDue: alerts.filter(a => a.type === 'EMI_DUE').length,
        emiOverdue: alerts.filter(a => a.type === 'EMI_OVERDUE').length,
        lowStock: alerts.filter(a => a.type === 'LOW_STOCK').length,
        pendingPayments: alerts.filter(a => a.type === 'PENDING_PAYMENT').length
      },
      alerts
    });
  } catch (err) {
    console.error('getNotifications error:', err);
    res.status(500).json({ error: err.message });
  }
};
