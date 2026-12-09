// Rutas de tacticas ATT&CK
// Solo lectura, requieren autenticacion
const router = require('express').Router();
const tacticsController = require('../controllers/tacticsController');
const { authenticateToken } = require('../middleware/auth');

// Todas las rutas de tacticas requieren estar autenticado
router.use(authenticateToken);

// GET /api/tactics — Listar todas las tacticas
router.get('/', tacticsController.list);

// GET /api/tactics/:attackId — Obtener una tactica con sus tecnicas
router.get('/:attackId', tacticsController.getById);

module.exports = router;