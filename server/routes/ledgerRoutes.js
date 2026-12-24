const express = require('express');
const router = express.Router();
const ledgerController = require('../controllers/ledgerController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, ledgerController.getAllLedgerEntries);
router.get('/customer/:customerId', requireAuth, ledgerController.getCustomerLedger);
router.post('/sync', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), ledgerController.syncLedger);
router.post('/entry', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), ledgerController.createLedgerEntry);

module.exports = router;
