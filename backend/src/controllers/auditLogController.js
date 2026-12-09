// Controlador de visor de audit logs (solo admin)
// Solo lectura: listar y filtrar logs de auditoría
const { AuditLog } = require('../models');

// ============================================================
// GET /api/audit-logs — Listar logs con filtros y paginación
// ============================================================
async function list(req, res, next) {
  try {
    const {
      page = 1,
      limit = 50,
      action,
      username,
      result,
      resourceType,
      dateFrom,
      dateTo,
      search
    } = req.query;

    // Construir filtro dinámico
    const filter = {};

    if (action) filter.action = action;
    if (username) filter.username = { $regex: username, $options: 'i' };
    if (result) filter.result = result;
    if (resourceType) filter.resourceType = resourceType;

    // Filtro de rango de fechas
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) {
        const to = new Date(dateTo);
        to.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = to;
      }
    }

    // Búsqueda general en username, action, ip
    if (search) {
      filter.$or = [
        { username: { $regex: search, $options: 'i' } },
        { action: { $regex: search, $options: 'i' } },
        { ip: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      AuditLog.countDocuments(filter)
    ]);

    res.json({
      logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/audit-logs/actions — Listar acciones disponibles
// ============================================================
async function getActions(req, res) {
  const actions = AuditLog.schema.path('action').enumValues;
  res.json(actions);
}

module.exports = {
  list,
  getActions
};
