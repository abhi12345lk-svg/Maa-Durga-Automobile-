const express = require('express');
const router = express.Router();
const rtoController = require('../controllers/rtoController');
const { requireAuth, authorize } = require('../middleware/auth');

// Agent Payout Diary Routes (must be before :id)
router.get('/agent-payouts', requireAuth, rtoController.getAgentPayouts);
router.get('/agent-statement', requireAuth, rtoController.getAgentStatement);
router.get('/colour-board', requireAuth, rtoController.getColourBoard);
router.post('/agent-payouts', requireAuth, authorize('ADMIN', 'MANAGER', 'STAFF'), rtoController.createAgentPayout);
router.put('/agent-payouts/:id', requireAuth, authorize('ADMIN', 'MANAGER', 'STAFF'), rtoController.updateAgentPayout);
router.delete('/agent-payouts/:id', requireAuth, authorize('ADMIN'), rtoController.deleteAgentPayout);

// Core RTO Record Routes
router.get('/by-vehicle', requireAuth, rtoController.getRtoByVehicle);
router.get('/', requireAuth, rtoController.getRtoRecords);
router.get('/:id', requireAuth, rtoController.getRtoRecordById);

router.post('/', requireAuth, authorize('ADMIN', 'MANAGER', 'STAFF'), rtoController.createRtoRecord);
router.put('/:id', requireAuth, authorize('ADMIN', 'MANAGER'), rtoController.updateRtoRecord);
router.delete('/:id', requireAuth, authorize('ADMIN'), rtoController.deleteRtoRecord);

module.exports = router;
