const { EngagementType, AuditLog } = require('../models');
const logger = require('../config/logger');

// GET /api/engagement-types — Listar tipos
async function list(req, res, next) {
  try {
    const types = await EngagementType.find()
      .populate('createdBy', 'username')
      .sort({ isDefault: -1, name: 1 })
      .lean();

    res.json({ count: types.length, engagementTypes: types });
  } catch (error) {
    next(error);
  }
}

// GET /api/engagement-types/:id — Obtener uno
async function getById(req, res, next) {
  try {
    const type = await EngagementType.findById(req.params.id)
      .populate('createdBy', 'username');

    if (!type) {
      return res.status(404).json({ error: 'Tipo de engagement no encontrado' });
    }
    res.json(type);
  } catch (error) {
    next(error);
  }
}

// POST /api/engagement-types — Crear tipo
async function create(req, res, next) {
  try {
    const { name, description, tabs, isDefault, customFields } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'El nombre es obligatorio' });
    }

    const engagementType = new EngagementType({
      name,
      description: description || '',
      tabs: tabs || [],
      customFields: customFields || [],
      isDefault: isDefault || false,
      createdBy: req.user._id
    });

    await engagementType.save();

    await AuditLog.logEvent({
      action: 'engagement_type_create',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: engagementType._id,
      resourceType: 'EngagementType',
      details: { name: engagementType.name, tabCount: engagementType.tabs.length },
      result: 'success'
    });

    logger.info(`Tipo de engagement creado: ${engagementType.name}`);

    res.status(201).json({
      message: 'Tipo de engagement creado',
      engagementType
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Ya existe un tipo con ese nombre' });
    }
    next(error);
  }
}

// PATCH /api/engagement-types/:id — Actualizar tipo
async function update(req, res, next) {
  try {
    const type = await EngagementType.findById(req.params.id);
    if (!type) {
      return res.status(404).json({ error: 'Tipo de engagement no encontrado' });
    }

    const { name, description, tabs, isDefault, customFields } = req.body;
    if (name !== undefined) type.name = name;
    if (description !== undefined) type.description = description;
    if (tabs !== undefined) type.tabs = tabs;
    if (customFields !== undefined) type.customFields = customFields;
    if (isDefault !== undefined) type.isDefault = isDefault;

    await type.save();

    await AuditLog.logEvent({
      action: 'engagement_type_update',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: type._id,
      resourceType: 'EngagementType',
      details: { name: type.name },
      result: 'success'
    });

    res.json({ message: 'Tipo actualizado', engagementType: type });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Ya existe un tipo con ese nombre' });
    }
    next(error);
  }
}

// DELETE /api/engagement-types/:id — Eliminar tipo
async function remove(req, res, next) {
  try {
    const type = await EngagementType.findById(req.params.id);
    if (!type) {
      return res.status(404).json({ error: 'Tipo de engagement no encontrado' });
    }

    await EngagementType.deleteOne({ _id: type._id });

    await AuditLog.logEvent({
      action: 'engagement_type_delete',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: type._id,
      resourceType: 'EngagementType',
      details: { name: type.name },
      result: 'success'
    });

    res.json({ message: 'Tipo eliminado' });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, getById, create, update, remove };