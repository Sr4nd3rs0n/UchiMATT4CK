// Controlador de engagements (ejercicios de Purple Team)
// CRUD completo con control de acceso por equipo
const { Engagement, AuditLog } = require('../models');
const Finding = require('../models/Finding');
const { createEngagementSchema, updateEngagementSchema } = require('../validators/engagement');
const logger = require('../config/logger');

// ============================================================
// GET /api/engagements — Listar engagements del usuario
// ============================================================
// Cada usuario solo ve los engagements donde es miembro del equipo
// Los admins ven todos
async function list(req, res, next) {
  try {
    let filter = {};

    // Si no es admin, solo ve engagements donde participa
    if (req.user.role !== 'admin') {
      filter = { 'team.userId': req.user._id };
    }

    if (req.query.status && typeof req.query.status === 'string') {
      filter.status = req.query.status;
    }

    const engagements = await Engagement.find(filter)
      .populate('team.userId', 'username email role')
      .populate('createdBy', 'username')
      .sort({ updatedAt: -1 })
      .lean();

    res.json({
      count: engagements.length,
      engagements
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/engagements/:id — Obtener un engagement por ID
// ============================================================
async function getById(req, res, next) {
  try {
    const engagement = await Engagement.findById(req.params.id)
      .populate('team.userId', 'username email role')
      .populate('createdBy', 'username')
      .populate('engagementType')
      .populate('findings');

    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    // Verificar acceso: solo miembros del equipo o admin
    if (req.user.role !== 'admin' && !engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({ error: 'No tienes acceso a este engagement' });
    }

    res.json(engagement);

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/engagements — Crear engagement
// ============================================================
// Solo leads y admins pueden crear engagements
async function create(req, res, next) {
  try {
    const data = createEngagementSchema.parse(req.body);

    const engagement = new Engagement({
      ...data,
      createdBy: req.user._id,
      // Anadir al creador como miembro del equipo automaticamente
      team: [
        { userId: req.user._id, role: req.user.role },
        ...data.team
      ]
    });

    await engagement.save();

    await AuditLog.logEvent({
      action: 'engagement_create',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: engagement._id,
      resourceType: 'Engagement',
      details: { name: engagement.name },
      result: 'success'
    });

    logger.info(`Engagement creado: ${engagement.name} por ${req.user.username}`);

    res.status(201).json({
      message: 'Engagement creado correctamente',
      engagement
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// PATCH /api/engagements/:id — Actualizar engagement
// ============================================================
async function update(req, res, next) {
  try {
    const data = updateEngagementSchema.parse(req.body);

    const engagement = await Engagement.findById(req.params.id);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    // Solo leads, admins o miembros del equipo pueden actualizar
    if (req.user.role !== 'admin' && !engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({ error: 'No tienes acceso a este engagement' });
    }

    const ALLOWED_UPDATE_FIELDS = ['name', 'client', 'scope', 'startDate', 'endDate', 'team', 'templateId', 'engagementType', 'notes', 'status'];
    for (const key of ALLOWED_UPDATE_FIELDS) {
      if (data[key] !== undefined) engagement[key] = data[key];
    }
    await engagement.save();

    await AuditLog.logEvent({
      action: 'engagement_update',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: engagement._id,
      resourceType: 'Engagement',
      details: { updatedFields: Object.keys(data) },
      result: 'success'
    });

    res.json({
      message: 'Engagement actualizado',
      engagement
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// DELETE /api/engagements/:id — Eliminar engagement
// ============================================================
// Solo admins pueden eliminar
async function remove(req, res, next) {
  try {
    const engagement = await Engagement.findById(req.params.id);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    await Engagement.deleteOne({ _id: engagement._id });

    await AuditLog.logEvent({
      action: 'engagement_delete',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: engagement._id,
      resourceType: 'Engagement',
      details: { name: engagement.name },
      result: 'success'
    });

    logger.info(`Engagement eliminado: ${engagement.name} por ${req.user.username}`);

    res.json({ message: 'Engagement eliminado' });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/engagements/:id/all-sessions — Sesiones unificadas de todas las pestañas
// ============================================================
async function listAllSessions(req, res, next) {
  try {
    const engagement = await Engagement.findById(req.params.id);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }
    if (req.user.role !== 'admin' && !engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({ error: 'No tienes acceso a este engagement' });
    }

    // Recoger sesiones de todas las pestañas y unificar por key
    const sessionMap = new Map();
    sessionMap.set('initial', { key: 'initial', label: 'Initial Execution', order: 0 });

    if (engagement.tabSessions) {
      for (const [, tabSess] of engagement.tabSessions) {
        if (Array.isArray(tabSess)) {
          for (const s of tabSess) {
            if (!sessionMap.has(s.key)) {
              sessionMap.set(s.key, { key: s.key, label: s.label, order: s.order });
            }
          }
        }
      }
    }

    const sessions = Array.from(sessionMap.values()).sort((a, b) => a.order - b.order);
    res.json({ sessions });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/engagements/:id/sessions/:tabKey — Listar sesiones de una pestaña
// ============================================================
async function listSessions(req, res, next) {
  try {
    const engagement = await Engagement.findById(req.params.id);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }
    if (req.user.role !== 'admin' && !engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({ error: 'No tienes acceso a este engagement' });
    }

    const tabKey = req.params.tabKey;
    const sessions = engagement.tabSessions?.get(tabKey) || [
      { key: 'initial', label: 'Initial Execution', order: 0 }
    ];

    res.json({ tabKey, sessions });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/engagements/:id/sessions/:tabKey — Añadir sesión a una pestaña
// ============================================================
async function addSession(req, res, next) {
  try {
    const engagement = await Engagement.findById(req.params.id);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    if (req.user.role !== 'admin' && !engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({ error: 'No tienes acceso a este engagement' });
    }

    const tabKey = req.params.tabKey;
    const { key, label } = req.body;

    if (!key || !label) {
      return res.status(400).json({ error: 'Se requiere key y label' });
    }

    // Obtener sesiones actuales o inicializar con la sesion por defecto
    if (!engagement.tabSessions) {
      engagement.tabSessions = new Map();
    }

    let sessions = engagement.tabSessions.get(tabKey);
    if (!sessions || !sessions.length) {
      sessions = [{ key: 'initial', label: 'Initial Execution', order: 0 }];
    }

    // Verificar que la key no exista ya
    if (sessions.find(s => s.key === key)) {
      return res.status(409).json({ error: `La sesión "${key}" ya existe en esta pestaña` });
    }

    const newOrder = Math.max(...sessions.map(s => s.order || 0)) + 1;
    sessions.push({ key, label, order: newOrder });

    engagement.tabSessions.set(tabKey, sessions);
    engagement.markModified('tabSessions');
    await engagement.save();

    // ---- CARRY-OVER AUTOMÁTICO ----
    // Buscar la sesión anterior (la de mayor order antes de la nueva)
    const previousSessions = sessions
      .filter(s => s.order < newOrder)
      .sort((a, b) => b.order - a.order);
    const previousSession = previousSessions[0];

    let carriedOver = 0;
    if (previousSession) {
      // Buscar findings de la sesión anterior marcados para carry-over
      const carryOverFindings = await Finding.find({
        engagementId: engagement._id,
        tabKey,
        session: previousSession.key,
        carryOver: true
      });

      if (carryOverFindings.length > 0) {
        const clones = carryOverFindings.map(f => ({
          engagementId: f.engagementId,
          tabKey: f.tabKey,
          session: key,
          carryOverFrom: f._id,
          techniqueRef: f.techniqueRef,
          tacticRef: f.tacticRef,
          title: f.title,
          severity: f.severity,
          status: 'draft',
          redTeam: {
            procedure: f.redTeam.procedure,
            tools: f.redTeam.tools,
            commands: f.redTeam.commands,
            outcome: 'success',   // Reset: pendiente de retesteo
            evidence: []          // Evidencias se generan nuevas en el retest
          },
          blueTeam: {
            detectionStatus: 'none',
            detectionMethod: '',
            timeToDetect: '',
            timeToRespond: '',
            logsCollected: '',
            detectionGaps: '',
            evidence: []
          },
          recommendations: f.recommendations,
          carryOver: false,  // Reset: el usuario decide de nuevo en esta sesión
          createdBy: req.user._id
        }));

        await Finding.insertMany(clones);
        carriedOver = clones.length;
      }
    }

    res.status(201).json({
      message: `Sesión añadida. ${carriedOver} findings trasladados automáticamente.`,
      tabKey,
      sessions: engagement.tabSessions.get(tabKey),
      carriedOver
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// DELETE /api/engagements/:id/sessions/:tabKey/:sessionKey — Eliminar sesión
// ============================================================
async function removeSession(req, res, next) {
  try {
    const engagement = await Engagement.findById(req.params.id);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    if (req.user.role !== 'admin' && !engagement.isTeamMember(req.user._id)) {
      return res.status(403).json({ error: 'No tienes acceso a este engagement' });
    }

    const { tabKey, sessionKey } = req.params;

    if (sessionKey === 'initial') {
      return res.status(400).json({ error: 'No se puede eliminar la sesión Initial Execution' });
    }

    const sessions = engagement.tabSessions?.get(tabKey);
    if (!sessions) {
      return res.status(404).json({ error: 'No hay sesiones para esta pestaña' });
    }

    const filtered = sessions.filter(s => s.key !== sessionKey);
    if (filtered.length === sessions.length) {
      return res.status(404).json({ error: 'Sesión no encontrada' });
    }

    engagement.tabSessions.set(tabKey, filtered);
    engagement.markModified('tabSessions');
    await engagement.save();

    res.json({
      message: 'Sesión eliminada',
      tabKey,
      sessions: engagement.tabSessions.get(tabKey)
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, getById, create, update, remove, listAllSessions, listSessions, addSession, removeSession };