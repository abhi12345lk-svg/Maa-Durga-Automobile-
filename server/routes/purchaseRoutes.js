const express = require('express');
const router = express.Router();
const purchaseController = require('../controllers/purchaseController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, purchaseController.getPurchases);
router.get('/:id', requireAuth, purchaseController.getPurchaseById);

router.post('/', requireAuth, authorize('ADMIN', 'MANAGER'), purchaseController.createPurchase);
router.put('/:id', requireAuth, authorize('ADMIN', 'MANAGER'), purchaseController.updatePurchase);
router.delete('/:id', requireAuth, authorize('ADMIN'), purchaseController.deletePurchase);

module.exports = router;
