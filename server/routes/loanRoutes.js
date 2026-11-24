const express = require('express');
const router = express.Router();
const loanController = require('../controllers/loanController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, loanController.getLoans);
router.get('/:id', requireAuth, loanController.getLoanById);

router.post('/', requireAuth, authorize('ADMIN', 'ACCOUNTANT', 'MANAGER'), loanController.createLoan);
router.post('/:id/collect-emi', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), loanController.collectLoanEmi);
router.post('/:id/bounce', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), loanController.markInstallmentBounced);
router.put('/:id', requireAuth, authorize('ADMIN', 'ACCOUNTANT', 'MANAGER'), loanController.updateLoan);
router.put('/:id/status', requireAuth, authorize('ADMIN', 'ACCOUNTANT', 'MANAGER'), loanController.updateLoan);
router.put('/:id/release-documents', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), loanController.releaseLoanDocuments);
router.post('/:id/release-documents', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), loanController.releaseLoanDocuments);

module.exports = router;
