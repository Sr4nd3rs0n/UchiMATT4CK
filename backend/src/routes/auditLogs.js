// Rutas de visor de audit logs (solo admin)
const router = require('express').Router();
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const auditLogController = require('../controllers/auditLogController');

// Todas las rutas requieren autenticación + rol admin
router.use(authenticateToken, authorize('admin'));

router.get('/', auditLogController.list);
router.get('/actions', auditLogController.getActions);

module.exports = router;
