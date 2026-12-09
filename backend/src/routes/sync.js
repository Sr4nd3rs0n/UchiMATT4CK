// Rutas de sincronizacion ATT&CK
// Solo admins pueden sincronizar
const router = require('express').Router();
const syncController = require('../controllers/syncController');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

// POST /api/sync/attack — Solo admins
router.post('/attack', authenticateToken, authorize('admin'), syncController.runSync);

module.exports = router;