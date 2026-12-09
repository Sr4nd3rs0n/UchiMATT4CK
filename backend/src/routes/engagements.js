// Rutas de engagements
const router = require('express').Router();
const engagementsController = require('../controllers/engagementsController');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

// Todas las rutas requieren autenticacion
router.use(authenticateToken);

// GET /api/engagements — Listar (filtrado por equipo automaticamente)
router.get('/', engagementsController.list);

// GET /api/engagements/:id — Detalle
router.get('/:id', engagementsController.getById);

// POST /api/engagements — Crear (solo lead y admin)
router.post('/', authorize('lead', 'admin'), engagementsController.create);

// PATCH /api/engagements/:id — Actualizar
router.patch('/:id', engagementsController.update);

// DELETE /api/engagements/:id — Eliminar (solo admin)
router.delete('/:id', authorize('admin'), engagementsController.remove);

// Sesiones de ejecución
router.get('/:id/all-sessions', engagementsController.listAllSessions);
router.get('/:id/sessions/:tabKey', engagementsController.listSessions);
router.post('/:id/sessions/:tabKey', engagementsController.addSession);
router.delete('/:id/sessions/:tabKey/:sessionKey', engagementsController.removeSession);

module.exports = router;