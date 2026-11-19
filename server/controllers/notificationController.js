const VehiclePurchase = require('../models/VehiclePurchase');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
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

    // 4. EMI Due & 5. EMI Overdue
    const activeFinance = await FinanceAccount.find({ isAccountClosed: false }).limit(20);
    activeFinance.forEach(acc => {
      (acc.installments || []).forEach(inst => {
        if (inst.status !== 'Paid') {
          const dueD = new Date(inst.dueDate);
          const isOverdue = dueD < today;
          const dueDays = Math.ceil((dueD - today) / (1000 * 60 * 60 * 24));
          const dueAmt = inst.installmentAmount - (inst.paidAmount || 0);

          if (isOverdue) {
            alerts.push({
              id: `ovd-${acc._id}-${inst.installmentNo}`,
              type: 'EMI_OVERDUE',
              title: `Overdue EMI: ${acc.customerName}`,
              desc: `₹${dueAmt.toLocaleString('en-IN')} overdue for ${acc.registrationNumber} (Instalment #${inst.installmentNo})`,
              severity: 'critical',
              tab: 'finance-accounts',
              date: inst.dueDate
            });
          } else if (dueDays >= 0 && dueDays <= 7) {
            alerts.push({
              id: `due-${acc._id}-${inst.installmentNo}`,
              type: 'EMI_DUE',
              title: `EMI Due in ${dueDays} days: ${acc.customerName}`,
              desc: `₹${dueAmt.toLocaleString('en-IN')} due on ${new Date(inst.dueDate).toLocaleDateString('en-IN')}`,
              severity: 'warning',
              tab: 'finance-accounts',
              date: inst.dueDate
            });
          }
        }
      });
    });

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
