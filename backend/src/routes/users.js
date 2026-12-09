// Rutas de gestión de usuarios (solo admin)
const router = require('express').Router();
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const usersController = require('../controllers/usersController');

// Todas las rutas requieren autenticación + rol admin
router.use(authenticateToken, authorize('admin'));

// CRUD
router.get('/', usersController.list);
router.get('/:id', usersController.getById);
router.post('/', usersController.create);
router.patch('/:id', usersController.update);

// Acciones especiales
router.post('/:id/reset-password', usersController.resetPassword);
router.post('/:id/reset-totp', usersController.resetTotp);

module.exports = router;
