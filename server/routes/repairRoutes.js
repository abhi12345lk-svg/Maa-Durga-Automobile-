const express = require('express');
const router = express.Router();
const repairController = require('../controllers/repairController');
const { requireAuth, authorize } = require('../middleware/auth');

// Vehicle History Lookup (must precede /:id)
router.get('/history/vehicle/:vin', requireAuth, repairController.getVehicleRepairHistory);

// Authoritative CRUD endpoints
router.get('/', requireAuth, repairController.getRepairs);
router.get('/:id', requireAuth, repairController.getRepairById);

router.post('/', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), repairController.createRepair);
router.put('/:id', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), repairController.updateRepair);
router.delete('/:id', requireAuth, authorize('ADMIN'), repairController.deleteRepair);

// Legacy Compatibility Adapters
router.post('/:id/parts', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), repairController.allocatePartLegacyAdapter);
router.post('/:id/allocate-parts', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), repairController.allocatePartLegacyAdapter);
router.post('/:id/labour', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), repairController.updateLabourLegacyAdapter);

module.exports = router;
