const express = require('express');
const router = express.Router();
const salesController = require('../controllers/salesController');
const { requireAuth, authorize } = require('../middleware/auth');

// Public or Authenticated routes
router.get('/vehicle-costing/:registrationNumber', requireAuth, salesController.getVehicleLandedCost);
router.get('/', requireAuth, salesController.getSales);
router.get('/:id', requireAuth, salesController.getSaleById);
router.post('/', requireAuth, authorize('ADMIN', 'MANAGER'), salesController.createSale);
router.delete('/:id', requireAuth, authorize('ADMIN'), salesController.deleteSale);

module.exports = router;
