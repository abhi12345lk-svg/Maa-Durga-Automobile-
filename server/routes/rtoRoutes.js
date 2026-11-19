const express = require('express');
const router = express.Router();
const rtoController = require('../controllers/rtoController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, rtoController.getRtoRecords);
router.get('/:id', requireAuth, rtoController.getRtoRecordById);

router.post('/', requireAuth, authorize('ADMIN', 'MANAGER', 'STAFF'), rtoController.createRtoRecord);
router.put('/:id', requireAuth, authorize('ADMIN', 'MANAGER'), rtoController.updateRtoRecord);
router.delete('/:id', requireAuth, authorize('ADMIN'), rtoController.deleteRtoRecord);

module.exports = router;
