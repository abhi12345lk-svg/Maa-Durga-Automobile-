const express = require('express');
const router = express.Router();
const activityLogController = require('../controllers/activityLogController');

router.get('/', activityLogController.getActivityLogs);
router.post('/', activityLogController.createActivityLog);
router.get('/export', activityLogController.exportActivityLogsCSV);
router.delete('/clear', activityLogController.clearActivityLogs);

module.exports = router;
