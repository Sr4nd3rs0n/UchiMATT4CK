// Rutas de plantillas e informes
const router = require('express').Router();
const templatesController = require('../controllers/templatesController');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

// Todas las rutas requieren autenticacion
router.use(authenticateToken);

// GET /api/templates — Listar plantillas
router.get('/', templatesController.list);

// POST /api/templates/upload — Subir plantilla (lead y admin)
router.post('/upload', authorize('lead', 'admin'), templatesController.upload);

// PUT /api/templates/:id — Actualizar plantilla (lead y admin)
router.put('/:id', authorize('lead', 'admin'), templatesController.update);

// DELETE /api/templates/:id — Eliminar plantilla (admin)
router.delete('/:id', authorize('admin'), templatesController.remove);

// POST /api/templates/generate/:engagementId — Generar informe (lead y admin)
router.post('/generate/:engagementId', authorize('lead', 'admin'), templatesController.generate);

module.exports = router;