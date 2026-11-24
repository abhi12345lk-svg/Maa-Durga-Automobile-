const express = require('express');
const router = express.Router();
const transferController = require('../controllers/transferController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, transferController.getTransfers);
router.get('/:id', requireAuth, transferController.getTransferById);

router.post('/', requireAuth, authorize('ADMIN', 'MANAGER', 'STAFF'), transferController.createTransfer);
router.patch('/:id/otp', requireAuth, authorize('ADMIN', 'MANAGER', 'STAFF'), transferController.updateOtpStatus);
router.put('/:id', requireAuth, authorize('ADMIN', 'MANAGER'), transferController.updateTransfer);
router.delete('/:id', requireAuth, authorize('ADMIN'), transferController.deleteTransfer);

module.exports = router;
