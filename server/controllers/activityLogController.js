const ActivityLog = require('../models/ActivityLog');
const { logActivity } = require('../services/activityLogger');

// @desc Get paginated activity logs with filtering and analytics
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

    const filter = {};

    if (modFilter && modFilter !== 'ALL') {
      filter.module = modFilter.toUpperCase();
    }

    if (actionFilter && actionFilter !== 'ALL') {
      filter.action = actionFilter.toUpperCase();
    }

    if (severityFilter && severityFilter !== 'ALL') {
      filter.severity = severityFilter.toUpperCase();
    }

    if (performedBy && performedBy !== 'ALL') {
      filter.performedBy = new RegExp(performedBy.trim(), 'i');
    }

    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.timestamp.$lte = end;
      }
    }

    if (search) {
      const q = search.trim();
      filter.$or = [
        { logId: new RegExp(q, 'i') },
        { description: new RegExp(q, 'i') },
        { entityId: new RegExp(q, 'i') },
        { performedBy: new RegExp(q, 'i') },
        { userRole: new RegExp(q, 'i') }
      ];
    }

    const total = await ActivityLog.countDocuments(filter);
    const logs = await ActivityLog.find(filter)
      .sort({ timestamp: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    // Stats
    const totalLogs = await ActivityLog.countDocuments();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayCount = await ActivityLog.countDocuments({ timestamp: { $gte: today } });
    const deleteCount = await ActivityLog.countDocuments({ action: 'DELETE' });
    const paymentsCount = await ActivityLog.countDocuments({ action: 'PAYMENT' });

    res.json({
      success: true,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)) || 1,
      stats: {
        totalLogs,
        todayCount,
        deleteCount,
        paymentsCount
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

// @desc Export activity logs to CSV
exports.exportActivityLogsCSV = async (req, res) => {
  try {
    const { module: modFilter, action: actionFilter, search, startDate, endDate } = req.query;
    const filter = {};

    if (modFilter && modFilter !== 'ALL') filter.module = modFilter.toUpperCase();
    if (actionFilter && actionFilter !== 'ALL') filter.action = actionFilter.toUpperCase();
    if (search) {
      const q = search.trim();
      filter.$or = [
        { description: new RegExp(q, 'i') },
        { entityId: new RegExp(q, 'i') },
        { performedBy: new RegExp(q, 'i') }
      ];
    }
    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.timestamp.$lte = end;
      }
    }

    const logs = await ActivityLog.find(filter).sort({ timestamp: -1 }).limit(1000);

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
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=MDA_Audit_Logs_${Date.now()}.csv`);
    res.status(200).send(csvContent);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Clear old activity logs (Admin only)
exports.clearActivityLogs = async (req, res) => {
  try {
    const { days = 90 } = req.query;
    const cutoff = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000);
    const result = await ActivityLog.deleteMany({ timestamp: { $lt: cutoff } });
    
    // Log this deletion itself
    await logActivity({
      action: 'DELETE',
      module: 'SETTINGS',
      description: `Pruned ${result.deletedCount} audit logs older than ${days} days.`,
      severity: 'WARNING',
      req
    });

    res.json({ success: true, deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
