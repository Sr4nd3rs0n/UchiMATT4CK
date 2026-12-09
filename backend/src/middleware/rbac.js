// Middleware RBAC (Role-Based Access Control)
// Controla que puede hacer cada rol en la aplicacion
// Se usa encadenado despues del middleware de autenticacion:
//   router.post('/engagements', authenticateToken, authorize('lead', 'admin'), controller)

// ============================================================
// authorize: comprueba que el usuario tenga uno de los roles permitidos
// ============================================================
// Recibe una lista de roles permitidos y devuelve un middleware
// Es una "factory function": authorize('lead', 'admin') devuelve una funcion middleware
function authorize(...allowedRoles) {
  return (req, res, next) => {
    // req.user fue puesto por authenticateToken
    if (!req.user) {
      return res.status(401).json({ error: 'No autenticado' });
    }

    // Comprobamos si el rol del usuario esta en la lista de roles permitidos
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'No tienes permisos para realizar esta accion',
        requiredRoles: allowedRoles,
        yourRole: req.user.role
      });
    }

    next();
  };
}

// ============================================================
// authorizeEngagementMember: comprueba pertenencia al equipo del engagement
// ============================================================
// Ademas del rol global, verifica que el usuario pertenezca
// al equipo del engagement especifico
// Se usa en rutas que operan sobre un engagement concreto:
//   router.get('/engagements/:id', authenticateToken, authorizeEngagementMember, controller)
const { Engagement } = require('../models');

async function authorizeEngagementMember(req, res, next) {
  try {
    // Los admin tienen acceso a todo sin ser miembros
    if (req.user.role === 'admin') {
      return next();
    }

    // Buscamos el engagement por :engagementId (findings) o :id (engagements)
    const engagementId = req.params.engagementId || req.params.id;
    const engagement = await Engagement.findById(engagementId);

    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    // Comprobamos si el usuario es miembro del equipo
    if (!engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({
        error: 'No perteneces al equipo de este engagement'
      });
    }

    // Guardamos el engagement y el rol del usuario en este engagement
    // para que los controladores no tengan que volver a buscarlo
    req.engagement = engagement;
    req.engagementRole = engagement.getMemberRole(req.user._id);

    next();

  } catch (error) {
    next(error);
  }
}

// ============================================================
// authorizeFindingEdit: controla quien puede editar que campo de un finding
// ============================================================
// Red solo edita campos redTeam, Blue solo campos blueTeam
// Lead y Admin editan todo
// Se usa en el endpoint PATCH /findings/:id
function authorizeFindingEdit(req, res, next) {
  const role = req.engagementRole || req.user.role;
  const fieldsBeingEdited = Object.keys(req.body);

  // Campos que cada rol puede editar
  const allowedFields = {
    red: ['redTeam', 'title', 'status'],
    blue: ['blueTeam', 'status'],
    lead: null,   // null = todos los campos
    admin: null
  };

  const allowed = allowedFields[role];

  // Si allowed es null, puede editar todo
  if (allowed === null) {
    return next();
  }

  // Comprobamos que todos los campos que intenta editar estan permitidos
  const forbidden = fieldsBeingEdited.filter(field => !allowed.includes(field));

  if (forbidden.length > 0) {
    return res.status(403).json({
      error: `Tu rol (${role}) no puede editar los campos: ${forbidden.join(', ')}`,
      allowedFields: allowed
    });
  }

  next();
}

module.exports = {
  authorize,
  authorizeEngagementMember,
  authorizeFindingEdit
};