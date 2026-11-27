const ActivityLog = require('../models/ActivityLog');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleSale = require('../models/VehicleSale');
const VehicleRepair = require('../models/VehicleRepair');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const Part = require('../models/Part');

/**
 * Log a system activity / audit trail event.
 * Non-blocking: will never crash the calling function.
 */
async function logActivity({
  action = 'OTHER',
  module = 'VEHICLES',
  description,
  entityId = '',
  entityType = '',
  performedBy,
  performedById,
  userRole,
  ipAddress,
  severity = 'INFO',
  metadata = {},
  req
}) {
  try {
    if (!description) return null;

    let actor = performedBy;
    let actorId = performedById;
    let role = userRole;
    let ip = ipAddress || '127.0.0.1';

    if (req) {
      if (req.user) {
        if (!actor) actor = req.user.name || req.user.username || 'System User';
        if (!actorId) actorId = req.user.id || req.user._id || '';
        if (!role) role = req.user.role || 'ADMIN';
      }
      ip = req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || ip;
      if (typeof ip === 'string' && ip.includes('::ffff:')) {
        ip = ip.replace('::ffff:', '');
      }
    }

    if (!actor) actor = 'Maa Durga Auto Admin';
    if (!role) role = 'ADMIN';

    const logId = `MDA-LOG-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const logEntry = await ActivityLog.create({
      logId,
      action,
      module,
      description: description.trim(),
      entityId: String(entityId || '').trim(),
      entityType: entityType || module,
      performedBy: actor,
      performedById: actorId ? String(actorId) : '',
      userRole: role,
      ipAddress: ip,
      severity,
      metadata,
      timestamp: new Date()
    });

    return logEntry;
  } catch (err) {
    console.error('Failed to write ActivityLog:', err.message);
    return null;
  }
}

/**
 * Seed initial activity logs from existing DB collections if none exist.
 */
async function seedInitialActivityLogs() {
  try {
    const existing = await ActivityLog.countDocuments();
    if (existing > 0) return;

    console.log('Seeding initial showroom audit trail activity logs...');
    const seedLogs = [];

    // 1. Initial System Setup
    seedLogs.push({
      logId: `MDA-LOG-${Date.now() - 86400000 * 5}-1001`,
      action: 'SETTINGS_CHANGE',
      module: 'SETTINGS',
      description: 'Configured Dealership Profile, GSTIN (22AAAAA0000A1Z5) & SBI Bank settlement account.',
      entityId: 'MDA-PROFILE',
      entityType: 'ShowroomSettings',
      performedBy: 'Maa Durga Auto Admin',
      userRole: 'ADMIN',
      severity: 'SUCCESS',
      timestamp: new Date(Date.now() - 86400000 * 5)
    });

    // 2. Fetch purchases and log
    const purchases = await VehiclePurchase.find().limit(5);
    purchases.forEach((p, idx) => {
      seedLogs.push({
        logId: `MDA-LOG-${Date.now() - 86400000 * (4 - idx)}-200${idx}`,
        action: 'CREATE',
        module: 'PURCHASES',
        description: `Acquired vehicle ${p.vehicleName || p.model} (${p.registrationNumber}) from seller ${p.sellerName} for ₹${Number(p.purchasePrice || 0).toLocaleString('en-IN')}.`,
        entityId: p.registrationNumber,
        entityType: 'VehiclePurchase',
        performedBy: 'Maa Durga Auto Admin',
        userRole: 'ADMIN',
        severity: 'SUCCESS',
        metadata: { purchaseId: p.purchaseId, purchasePrice: p.purchasePrice },
        timestamp: new Date(Date.now() - 86400000 * (4 - idx))
      });
    });

    // 3. Fetch workshop repairs and log
    const repairs = await VehicleRepair.find().limit(5);
    repairs.forEach((r, idx) => {
      seedLogs.push({
        logId: `MDA-LOG-${Date.now() - 86400000 * (3 - idx)}-300${idx}`,
        action: 'CREATE',
        module: 'REPAIRS',
        description: `Opened Job Card #${r.repairId} for ${r.registrationNumber}: "${r.repairDescription}" (Total Cost: ₹${Number(r.totalRepairCost || 0).toLocaleString('en-IN')}).`,
        entityId: r.repairId,
        entityType: 'VehicleRepair',
        performedBy: r.technicianName || 'Head Workshop Mechanic',
        userRole: 'WORKSHOP',
        severity: 'INFO',
        metadata: { partsCost: r.partsCost, labourCharges: r.labourCharges },
        timestamp: new Date(Date.now() - 86400000 * (3 - idx))
      });
    });

    // 4. Fetch sales and log
    const sales = await VehicleSale.find().limit(5);
    sales.forEach((s, idx) => {
      const sp = Number(s.sellingPrice || s.totalAmount || 0);
      const prof = Number(s.netProfit !== undefined ? s.netProfit : (s.profit || 0));
      seedLogs.push({
        logId: `MDA-LOG-${Date.now() - 86400000 * (2 - idx)}-400${idx}`,
        action: 'PAYMENT',
        module: 'SALES',
        description: `Executed sales deal Invoice #${s.invoiceNo || s.saleId} for ${s.vehicleName} (${s.registrationNumber || s.registrationNo}) to customer ${s.customerName}. Selling: ₹${sp.toLocaleString('en-IN')}, Landed Profit: +₹${prof.toLocaleString('en-IN')}.`,
        entityId: s.invoiceNo || s.saleId,
        entityType: 'VehicleSale',
        performedBy: 'Maa Durga Auto Admin',
        userRole: 'ADMIN',
        severity: 'SUCCESS',
        metadata: { sellingPrice: sp, netProfit: prof, customer: s.customerName },
        timestamp: new Date(Date.now() - 86400000 * (2 - idx))
      });
    });

    // 5. Fetch RTO & Transfers
    const transfers = await OwnershipTransfer.find().limit(3);
    transfers.forEach((t, idx) => {
      seedLogs.push({
        logId: `MDA-LOG-${Date.now() - 86400000 * 2}-500${idx}`,
        action: 'STATUS_CHANGE',
        module: 'TRANSFERS',
        description: `Submitted Form 29/30 RTO Ownership Transfer application for ${t.registrationNumber} from ${t.currentOwner} to ${t.newOwner} at Raipur RTO (CG-04).`,
        entityId: t.registrationNumber,
        entityType: 'OwnershipTransfer',
        performedBy: 'RTO Operations Desk',
        userRole: 'STAFF',
        severity: 'INFO',
        timestamp: new Date(Date.now() - 86400000 * 2)
      });
    });

    // 6. Fetch Finance & Loans
    const finances = await FinanceAccount.find().limit(3);
    finances.forEach((f, idx) => {
      seedLogs.push({
        logId: `MDA-LOG-${Date.now() - 86400000}-600${idx}`,
        action: 'CREATE',
        module: 'FINANCE',
        description: `Disbursed institutional finance account ${f.financeId} for ${f.registrationNumber} (${f.customer}). Disbursed: ₹${Number(f.financeAmount || 0).toLocaleString('en-IN')} across ${f.totalEMI} EMIs.`,
        entityId: f.financeId,
        entityType: 'FinanceAccount',
        performedBy: 'Finance Desk',
        userRole: 'ACCOUNTANT',
        severity: 'SUCCESS',
        timestamp: new Date(Date.now() - 86400000)
      });
    });

    if (seedLogs.length > 0) {
      await ActivityLog.insertMany(seedLogs);
      console.log(`Seeded ${seedLogs.length} showroom audit trail activity logs.`);
    }
  } catch (err) {
    console.error('seedInitialActivityLogs error:', err.message);
  }
}

module.exports = {
  logActivity,
  seedInitialActivityLogs
};
