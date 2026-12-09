// Controlador de sincronizacion ATT&CK
// Solo accesible por admins
const { syncAttack } = require('../services/attackSync');
const { AuditLog } = require('../models');
const logger = require('../config/logger');

// ============================================================
// POST /api/sync/attack — Lanzar sincronizacion con MITRE
// ============================================================
// Descarga el bundle STIX y actualiza tacticas/tecnicas en la BD
// Solo admins pueden ejecutar esto
async function runSync(req, res, next) {
  try {
    logger.info(`Sync ATT&CK iniciado por: ${req.user.username}`);

    const summary = await syncAttack();

    // Registrar en audit log
    await AuditLog.logEvent({
      action: 'attack_sync',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      details: summary,
      result: 'success'
    });

    res.json({
      message: 'Sincronizacion completada',
      ...summary
    });

  } catch (error) {
    // Registrar fallo en audit log
    await AuditLog.logEvent({
      action: 'attack_sync',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      details: { error: error.message },
      result: 'error'
    });

    next(error);
  }
}

module.exports = { runSync };