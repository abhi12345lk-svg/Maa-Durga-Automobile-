const express = require('express');
const router = express.Router();

// Modular Sub-Routers
const authRoutes = require('./authRoutes');
const customerRoutes = require('./customerRoutes');
const purchaseRoutes = require('./purchaseRoutes');
const transferRoutes = require('./transferRoutes');
const partsRoutes = require('./partsRoutes');
const rtoRoutes = require('./rtoRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const repairRoutes = require('./repairRoutes');
const financeRoutes = require('./financeRoutes');
const loanRoutes = require('./loanRoutes');
const ledgerRoutes = require('./ledgerRoutes');
const paymentRoutes = require('./paymentRoutes');
const salesRoutes = require('./salesRoutes');
const reportRoutes = require('./reportRoutes');
const notificationRoutes = require('./notificationRoutes');
const activityLogRoutes = require('./activityLogRoutes');
const backupRoutes = require('./backupRoutes');

// Mount modular sub-routes
router.use('/auth', authRoutes);
router.use('/customers', customerRoutes);
router.use('/sellers', customerRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/vehicle-purchases', purchaseRoutes);
router.use('/sales', salesRoutes);
router.use('/vehicle-sales', salesRoutes);
router.use('/transfers', transferRoutes);
router.use('/ownership-transfers', transferRoutes);
router.use('/parts', partsRoutes);
router.use('/rto', rtoRoutes);
router.use('/rto-records', rtoRoutes);
router.use('/repairs', repairRoutes);
router.use('/vehicle-repairs', repairRoutes);
router.use('/job-cards', repairRoutes);
router.use('/services', repairRoutes);
router.use('/finance-accounts', financeRoutes);
router.use('/loans', loanRoutes);
router.use('/loan-records', loanRoutes);
router.use('/ledger', ledgerRoutes);
router.use('/payments', paymentRoutes);
router.use('/expenses', paymentRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/dashboard-stats', dashboardRoutes);
router.use('/reports', reportRoutes);
router.use('/notifications', notificationRoutes);
router.use('/activity-logs', activityLogRoutes);
router.use('/audit-logs', activityLogRoutes);
router.use('/backup', backupRoutes);

// Fallback to legacy master router for full backward compatibility
const legacyRouter = require('./api_mongo');
router.use('/', legacyRouter);

module.exports = router;
