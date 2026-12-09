const { Router } = require('express');
const controller = require('../controllers/engagementTypesController');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

const router = Router();

router.use(authenticateToken);

// Listar — cualquier usuario autenticado
router.get('/', controller.list);

// Obtener uno
router.get('/:id', controller.getById);

// Crear, actualizar, eliminar — solo admin
router.post('/', authorize('admin'), controller.create);
router.patch('/:id', authorize('admin'), controller.update);
router.delete('/:id', authorize('admin'), controller.remove);

module.exports = router;