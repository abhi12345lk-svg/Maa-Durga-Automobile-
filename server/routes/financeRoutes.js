const express = require('express');
const router = express.Router();
const financeController = require('../controllers/financeController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, financeController.getFinanceAccounts);
router.get('/:id', requireAuth, financeController.getFinanceAccountById);

router.post('/', requireAuth, authorize('ADMIN', 'ACCOUNTANT', 'MANAGER'), financeController.createFinanceAccount);
router.post('/:id/collect-emi', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), financeController.collectEmi);
router.delete('/:id/last-payment', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), financeController.undoLastPayment);
router.post('/:id/bounce', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), financeController.markInstallmentBounced);
router.put('/:id/status', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), financeController.updateFinanceStatus);

module.exports = router;
