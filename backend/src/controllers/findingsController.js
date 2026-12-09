// Controlador de findings (hallazgos de Purple Team)
// Cada finding vincula una tecnica ATT&CK con la perspectiva Red y Blue
const { Finding, Engagement, AuditLog } = require('../models');
const { createFindingSchema, updateFindingSchema } = require('../validators/finding');
const logger = require('../config/logger');

// ============================================================
// GET /api/engagements/:engagementId/findings — Listar findings
// ============================================================
// Soporta filtros por tactica, tecnica, severidad y estado
async function list(req, res, next) {
  try {
    const { engagementId } = req.params;
    const filter = { engagementId };

    // Filtros opcionales
    if (req.query.tactic) {
      filter['tacticRef.attackId'] = req.query.tactic.toUpperCase();
    }
    if (req.query.technique) {
      filter['techniqueRef.attackId'] = req.query.technique.toUpperCase();
    }
    if (req.query.severity) {
      filter.severity = req.query.severity;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.tabKey) {
      filter.tabKey = req.query.tabKey;
    }
    if (req.query.session) {
      filter.session = req.query.session;
    }

    const findings = await Finding.find(filter)
      .populate('createdBy', 'username role')
      .sort({ 'tacticRef.attackId': 1, 'techniqueRef.attackId': 1 })
      .lean();

    res.json({
      count: findings.length,
      findings
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/engagements/:engagementId/findings/:id — Detalle
// ============================================================
async function getById(req, res, next) {
  try {
    const finding = await Finding.findOne({
      _id: req.params.id,
      engagementId: req.params.engagementId
    }).populate('createdBy', 'username role');

    if (!finding) {
      return res.status(404).json({ error: 'Finding no encontrado' });
    }

    res.json(finding);

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/engagements/:engagementId/findings — Crear finding
// ============================================================
async function create(req, res, next) {
  try {
    const data = createFindingSchema.parse(req.body);
    const { engagementId } = req.params;

    // Verificar que el engagement existe
    const engagement = await Engagement.findById(engagementId);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    // Verificar que el usuario es miembro del equipo
    if (req.user.role !== 'admin' && !engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({ error: 'No eres miembro de este engagement' });
    }

    const finding = new Finding({
      ...data,
      engagementId,
      createdBy: req.user._id
    });

    await finding.save();

    // Anadir referencia al engagement
    engagement.findings.push(finding._id);
    await engagement.save();

    await AuditLog.logEvent({
      action: 'finding_create',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: finding._id,
      resourceType: 'Finding',
      details: {
        engagement: engagement.name,
        technique: data.techniqueRef?.attackId || data.title,
        title: data.title
      },
      result: 'success'
    });

    logger.info(`Finding creado: ${data.title} en ${engagement.name}`);

    res.status(201).json({
      message: 'Finding creado correctamente',
      finding
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// PATCH /api/engagements/:engagementId/findings/:id — Actualizar
// ============================================================
// El RBAC controla que campos puede editar cada rol
async function update(req, res, next) {
  try {
    const data = updateFindingSchema.parse(req.body);

    const finding = await Finding.findOne({
      _id: req.params.id,
      engagementId: req.params.engagementId
    });

    if (!finding) {
      return res.status(404).json({ error: 'Finding no encontrado' });
    }

    // El middleware authorizeFindingEdit ya filtro los campos permitidos
    Object.assign(finding, data);
    await finding.save();

    await AuditLog.logEvent({
      action: 'finding_update',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: finding._id,
      resourceType: 'Finding',
      details: { updatedFields: Object.keys(data) },
      result: 'success'
    });

    res.json({
      message: 'Finding actualizado',
      finding
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// DELETE /api/engagements/:engagementId/findings/:id — Eliminar
// ============================================================
async function remove(req, res, next) {
  try {
    const finding = await Finding.findOne({
      _id: req.params.id,
      engagementId: req.params.engagementId
    });

    if (!finding) {
      return res.status(404).json({ error: 'Finding no encontrado' });
    }

    // Quitar referencia del engagement
    await Engagement.updateOne(
      { _id: req.params.engagementId },
      { $pull: { findings: finding._id } }
    );

    await Finding.deleteOne({ _id: finding._id });

    await AuditLog.logEvent({
      action: 'finding_delete',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: finding._id,
      resourceType: 'Finding',
      details: { title: finding.title },
      result: 'success'
    });

    res.json({ message: 'Finding eliminado' });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/engagements/:engagementId/findings/import — Bulk import
// ============================================================
async function bulkImport(req, res, next) {
  try {
    const { engagementId } = req.params;
    const { findings: rows, tabKey = 'killchain', session = 'initial' } = req.body;

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'Se requiere un array "findings" no vacío' });
    }

    if (rows.length > 500) {
      return res.status(400).json({ error: 'Máximo 500 findings por importación' });
    }

    const engagement = await Engagement.findById(engagementId);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    if (req.user.role !== 'admin' && !engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({ error: 'No eres miembro de este engagement' });
    }

    const created = [];
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      try {
        const row = rows[i];
        const data = createFindingSchema.parse({
          title: row.title || `Finding importado ${i + 1}`,
          severity: row.severity || 'medium',
          status: row.status || 'draft',
          tabKey,
          session,
          techniqueRef: row.techniqueRef || undefined,
          tacticRef: row.tacticRef || undefined,
          redTeam: row.redTeam || undefined,
          blueTeam: row.blueTeam || undefined,
          recommendations: row.recommendations || '',
          carryOver: row.carryOver || false,
          customFields: row.customFields || {}
        });

        const finding = new Finding({
          ...data,
          engagementId,
          createdBy: req.user._id
        });

        await finding.save();
        engagement.findings.push(finding._id);
        created.push({ index: i, _id: finding._id, title: finding.title });
      } catch (err) {
        errors.push({ index: i, error: err.message || 'Error de validación' });
      }
    }

    if (created.length > 0) {
      await engagement.save();

      await AuditLog.logEvent({
        action: 'findings_import',
        userId: req.user._id,
        username: req.user.username,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        resourceId: engagement._id,
        resourceType: 'Engagement',
        details: { count: created.length, tabKey, session },
        result: 'success'
      });
    }

    logger.info(`Import: ${created.length} findings creados, ${errors.length} errores en ${engagement.name}`);

    res.status(201).json({
      message: `${created.length} findings importados${errors.length ? `, ${errors.length} errores` : ''}`,
      created: created.length,
      errors
    });

  } catch (error) {
    next(error);
  }
}

module.exports = { list, getById, create, update, remove, bulkImport };