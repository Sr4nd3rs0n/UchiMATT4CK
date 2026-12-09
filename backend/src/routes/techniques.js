// Rutas de tecnicas ATT&CK
// Solo lectura, requieren autenticacion
const router = require('express').Router();
const techniquesController = require('../controllers/techniquesController');
const { authenticateToken } = require('../middleware/auth');

// Todas las rutas de tecnicas requieren estar autenticado
router.use(authenticateToken);

// GET /api/techniques — Listar con filtros y paginacion
router.get('/', techniquesController.list);

// GET /api/techniques/:attackId — Detalle de una tecnica
router.get('/:attackId', techniquesController.getById);

module.exports = router;