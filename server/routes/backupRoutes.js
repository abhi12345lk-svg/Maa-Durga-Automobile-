const express = require('express');
const router = express.Router();
const backupController = require('../controllers/backupController');
const { requireAuth, authorize } = require('../middleware/auth');

// All backup and disaster recovery endpoints strictly require ADMIN privileges
router.use(requireAuth, authorize('ADMIN'));

// In-App Backup endpoints
router.post('/create', backupController.createBackup);
router.post('/', backupController.createBackup);

router.get('/list', backupController.listBackups);
router.get('/', backupController.listBackups);
router.get('/recovery-status', backupController.getRecoveryStatus);

router.get('/export-instant', backupController.exportInstantBackup);
router.get('/export-json', backupController.exportInstantBackup);

router.get('/download/:filename', backupController.downloadBackup);
router.get('/download', backupController.exportInstantBackup);

router.post('/restore', backupController.restoreBackup);
router.post('/restore/:filename', backupController.restoreBackup);

router.delete('/:filename', backupController.deleteBackup);

module.exports = router;
