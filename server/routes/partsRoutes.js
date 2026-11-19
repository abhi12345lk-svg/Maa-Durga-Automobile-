const express = require('express');
const router = express.Router();
const partsController = require('../controllers/partsController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, partsController.getParts);
router.get('/:id', requireAuth, partsController.getPartById);

router.post('/', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), partsController.createPart);
router.post('/:id/stock-movement', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), partsController.recordStockMovement);
router.put('/:id', requireAuth, authorize('ADMIN', 'MANAGER'), partsController.updatePart);
router.delete('/:id', requireAuth, authorize('ADMIN'), partsController.deletePart);

module.exports = router;
