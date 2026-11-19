const express = require('express');
const router = express.Router();
const repairController = require('../controllers/repairController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, repairController.getRepairs);
router.get('/:id', requireAuth, repairController.getRepairById);

router.post('/', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), repairController.createRepair);
router.put('/:id', requireAuth, authorize('ADMIN', 'MANAGER', 'WORKSHOP'), repairController.updateRepair);
router.delete('/:id', requireAuth, authorize('ADMIN'), repairController.deleteRepair);

module.exports = router;
