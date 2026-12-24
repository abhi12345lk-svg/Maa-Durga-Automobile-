const express = require('express');
const router = express.Router();
const activityLogController = require('../controllers/activityLogController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, authorize('ADMIN', 'MANAGER', 'ACCOUNTANT'), activityLogController.getActivityLogs);
router.post('/', requireAuth, activityLogController.createActivityLog);
router.get('/export', requireAuth, authorize('ADMIN', 'MANAGER', 'ACCOUNTANT'), activityLogController.exportActivityLogsCSV);
router.delete('/clear', requireAuth, authorize('ADMIN'), activityLogController.clearActivityLogs);

module.exports = router;
