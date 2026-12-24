const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { requireAuth, authorize } = require('../middleware/auth');

router.get('/', requireAuth, paymentController.getPayments);
router.get('/expenses', requireAuth, paymentController.getExpenses);
router.get('/:id', requireAuth, paymentController.getPaymentById);

router.post('/', requireAuth, authorize('ADMIN', 'ACCOUNTANT', 'MANAGER'), paymentController.createPayment);
router.put('/:id', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), paymentController.updatePayment);
router.delete('/:id', requireAuth, authorize('ADMIN'), paymentController.deletePayment);

router.post('/expenses', requireAuth, authorize('ADMIN', 'ACCOUNTANT'), paymentController.createExpense);
router.delete('/expenses/:id', requireAuth, authorize('ADMIN'), paymentController.deleteExpense);

module.exports = router;
