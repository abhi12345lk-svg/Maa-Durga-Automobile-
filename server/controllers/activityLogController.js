const ActivityLog = require('../models/ActivityLog');
const { logActivity } = require('../services/activityLogger');

const buildAuditFilter = ({ search, modFilter, actionFilter, severityFilter, performedBy, startDate, endDate }) => {
  const filter = {};
  if (modFilter && modFilter !== 'ALL') filter.module = modFilter.toUpperCase();
  if (actionFilter && actionFilter !== 'ALL') filter.action = actionFilter.toUpperCase();
  if (severityFilter && severityFilter !== 'ALL') filter.severity = severityFilter.toUpperCase();
  if (performedBy && performedBy !== 'ALL') {
    filter.performedBy = new RegExp(`^${performedBy.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }
  if (startDate || endDate) {
    filter.timestamp = {};
    if (startDate) {
      const s = new Date(startDate);
      s.setHours(0, 0, 0, 0);
      filter.timestamp.$gte = s;
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.timestamp.$lte = end;
    }
  }
  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { logId: new RegExp(q, 'i') },
      { description: new RegExp(q, 'i') },
      { entityId: new RegExp(q, 'i') },
      { performedBy: new RegExp(q, 'i') },
      { userRole: new RegExp(q, 'i') }
    ];
  }
  return filter;
};

// @desc Get paginated activity logs with filtering, analytics & actor list
exports.getActivityLogs = async (req, res) => {
  try {
    const {
      search,
      module: modFilter,
      action: actionFilter,
      severity: severityFilter,
      performedBy,
      startDate,
      endDate,
      page = 1,
      limit = 50
    } = req.query;

    const filter = buildAuditFilter({
      search, modFilter, actionFilter, severityFilter, performedBy, startDate, endDate
    });

    const [total, logs, totalLogs, deleteCount, paymentsCount, criticalCount, distinctActors] = await Promise.all([
      ActivityLog.countDocuments(filter),
      ActivityLog.find(filter)
        .sort({ timestamp: -1, createdAt: -1 })
        .skip((Math.max(1, Number(page)) - 1) * Number(limit))
        .limit(Number(limit)),
      ActivityLog.countDocuments(),
      ActivityLog.countDocuments({ action: 'DELETE' }),
      ActivityLog.countDocuments({ action: 'PAYMENT' }),
      ActivityLog.countDocuments({ severity: { $in: ['WARNING', 'CRITICAL'] } }),
      ActivityLog.distinct('performedBy')
    ]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayCount = await ActivityLog.countDocuments({ timestamp: { $gte: today } });

    res.json({
      success: true,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)) || 1,
      actorsList: (distinctActors || []).filter(Boolean).sort(),
      stats: {
        totalLogs,
        todayCount,
        deleteCount,
        paymentsCount,
        criticalCount
      },
      data: logs
    });
  } catch (err) {
    console.error('getActivityLogs error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Manually create an activity log entry
exports.createActivityLog = async (req, res) => {
  try {
    const { action, module, description, entityId, entityType, severity, metadata } = req.body;
    if (!description) {
      return res.status(400).json({ error: 'Description is required' });
    }

    const logEntry = await logActivity({
      action: action || 'OTHER',
      module: module || 'VEHICLES',
      description,
      entityId,
      entityType,
      severity,
      metadata,
      req
    });

    res.status(201).json({ success: true, data: logEntry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Export activity logs to CSV (Protected)
exports.exportActivityLogsCSV = async (req, res) => {
  try {
    const {
      module: modFilter,
      action: actionFilter,
      severity: severityFilter,
      performedBy,
      search,
      startDate,
      endDate
    } = req.query;

    const filter = buildAuditFilter({
      search, modFilter, actionFilter, severityFilter, performedBy, startDate, endDate
    });

    const logs = await ActivityLog.find(filter).sort({ timestamp: -1 }).limit(2000);

    const headers = ['Timestamp', 'Log ID', 'Module', 'Action', 'Severity', 'Description', 'Entity Ref', 'User', 'Role', 'IP Address'];
    const rows = logs.map(l => [
      new Date(l.timestamp).toLocaleString('en-IN'),
      l.logId,
      l.module,
      l.action,
      l.severity,
      `"${(l.description || '').replace(/"/g, '""')}"`,
      `"${l.entityId || ''}"`,
      `"${l.performedBy || ''}"`,
      l.userRole || 'ADMIN',
      l.ipAddress || 'Local'
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv;charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=MDA_Audit_Logs_${Date.now()}.csv`);
    res.status(200).send(csvContent);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Clear old activity logs (Master Admin only)
exports.clearActivityLogs = async (req, res) => {
  try {
    const { days = 90 } = req.query;
    const cutoff = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000);
    const result = await ActivityLog.deleteMany({ timestamp: { $lt: cutoff } });

    await logActivity({
      action: 'DELETE',
      module: 'SECURITY',
      description: `Pruned ${result.deletedCount} archived audit logs older than ${days} days.`,
      severity: 'WARNING',
      metadata: { days: Number(days), deletedCount: result.deletedCount },
      req
    });

    res.json({ success: true, deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
