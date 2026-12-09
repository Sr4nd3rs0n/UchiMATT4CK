// Rutas de findings (anidadas bajo engagements)
// Base: /api/engagements/:engagementId/findings
const router = require('express').Router({ mergeParams: true });
// mergeParams: true permite acceder a :engagementId desde el router padre
const findingsController = require('../controllers/findingsController');
const exportController = require('../controllers/exportController');
const { authenticateToken } = require('../middleware/auth');
const { authorize, authorizeEngagementMember, authorizeFindingEdit } = require('../middleware/rbac');

// Todas las rutas requieren autenticacion y pertenencia al engagement
router.use(authenticateToken);
router.use(authorizeEngagementMember);

// GET — Exportar findings (ANTES de /:id para que no capture "export" como id)
router.get('/export', exportController.exportFindings);

// POST — Importar findings en bulk
router.post('/import', findingsController.bulkImport);

// GET — Listar findings del engagement
router.get('/', findingsController.list);

// GET — Detalle de un finding
router.get('/:id', findingsController.getById);

// POST — Crear finding
router.post('/', findingsController.create);

// PATCH — Actualizar finding (con RBAC por campo)
router.patch('/:id', authorizeFindingEdit, findingsController.update);

// DELETE — Eliminar finding (solo lead y admin)
router.delete('/:id', authorize('lead', 'admin'), findingsController.remove);

module.exports = router;
