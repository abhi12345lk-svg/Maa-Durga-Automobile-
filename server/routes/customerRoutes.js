const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { requireAuth, authorize } = require('../middleware/auth');

// All authenticated roles can view customers and sellers
router.get('/', requireAuth, customerController.getCustomers);
router.get('/sellers', requireAuth, customerController.getSellers);
router.get('/:id', requireAuth, customerController.getCustomerById);

// Creation and modification
router.post('/', requireAuth, authorize('ADMIN', 'MANAGER', 'STAFF'), customerController.createCustomer);
router.put('/:id', requireAuth, authorize('ADMIN', 'MANAGER'), customerController.updateCustomer);
router.delete('/:id', requireAuth, authorize('ADMIN'), customerController.deleteCustomer);

module.exports = router;
