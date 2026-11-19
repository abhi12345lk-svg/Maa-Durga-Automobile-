const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { requireAuth } = require('../middleware/auth');

router.get('/all-reports', requireAuth, reportController.getReportData);
router.get('/', requireAuth, reportController.getReportData);

module.exports = router;
