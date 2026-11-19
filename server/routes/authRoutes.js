const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { requireAuth, authorize } = require('../middleware/auth');

// Public
router.post('/login', userController.login);

// Protected
router.get('/me', requireAuth, userController.getMe);
router.get('/users', requireAuth, authorize('ADMIN', 'MANAGER'), userController.getUsers);
router.post('/users', requireAuth, authorize('ADMIN'), userController.createUser);
router.put('/users/:id', requireAuth, authorize('ADMIN'), userController.updateUser);
router.delete('/users/:id', requireAuth, authorize('ADMIN'), userController.deleteUser);

module.exports = router;
