const mongoose = require('mongoose');
const Engagement = require('../models/Engagement');
const Finding = require('../models/Finding');

async function getStats(req, res, next) {
  try {
    const { engagementIds } = req.query;

    let findingMatch = {};
    let engagementMatch = {};

    if (engagementIds) {
      const ids = engagementIds.split(',').map(id => new mongoose.Types.ObjectId(id.trim()));
      findingMatch = { engagementId: { $in: ids } };
      engagementMatch = { _id: { $in: ids } };
    }

    // Contadores de engagements por estado
    const engagementsByStatus = await Engagement.aggregate([
      ...(Object.keys(engagementMatch).length ? [{ $match: engagementMatch }] : []),
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const totalEngagements = engagementsByStatus.reduce((sum, s) => sum + s.count, 0);

    // Contadores de findings (filtrados si hay engagementId)
    const totalFindings = await Finding.countDocuments(findingMatch);

    const findingsBySeverity = await Finding.aggregate([
      { $match: findingMatch },
      { $group: { _id: '$severity', count: { $sum: 1 } } }
    ]);

    const findingsByDetection = await Finding.aggregate([
      { $match: findingMatch },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        // 'detected' cuenta cualquier nivel de detección (telemetry, alerted, detected, blocked)
        detected: { $sum: { $cond: [{ $ne: ['$blueTeam.detectionStatus', 'none'] }, 1, 0] } },
        // 'blocked' cuenta solo los bloqueados
        blocked: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'blocked'] }, 1, 0] } },
        // Desglose por nivel de detección
        telemetry: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'telemetry'] }, 1, 0] } },
        alerted: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'alerted'] }, 1, 0] } },
        detectedOnly: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'detected'] }, 1, 0] } }
      }}
    ]);

    const detection = findingsByDetection[0] || { total: 0, detected: 0, blocked: 0, telemetry: 0, alerted: 0, detectedOnly: 0 };

    // Findings por táctica (top 10)
    const findingsByTactic = await Finding.aggregate([
      { $match: findingMatch },
      { $group: { _id: '$tacticId', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Engagements recientes (últimos 5)
    const recentEngagements = await Engagement.find(engagementMatch)
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name status client.name startDate endDate createdAt');

    res.json({
      engagements: {
        total: totalEngagements,
        byStatus: engagementsByStatus
      },
      findings: {
        total: totalFindings,
        bySeverity: findingsBySeverity,
        detection: {
          total: detection.total,
          detected: detection.detected,
          blocked: detection.blocked,
          telemetry: detection.telemetry,
          alerted: detection.alerted,
          detectedOnly: detection.detectedOnly,
          detectionRate: detection.total > 0
            ? Math.round((detection.detected / detection.total) * 100)
            : 0,
          blockRate: detection.total > 0
            ? Math.round((detection.blocked / detection.total) * 100)
            : 0
        },
        byTactic: findingsByTactic
      },
      recentEngagements
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/dashboard/compare — Comparar sesiones de un engagement
// ============================================================
// Recibe: engagementId, sessions (comma-separated session keys)
// Devuelve stats por cada sesión para comparar
async function compareStats(req, res, next) {
  try {
    const { engagementId, sessions, tabKey } = req.query;

    if (!engagementId || !sessions) {
      return res.status(400).json({ error: 'Se requiere engagementId y sessions' });
    }

    const sessionList = sessions.split(',').map(s => s.trim());
    const engId = new mongoose.Types.ObjectId(engagementId);

    // Total base = findings de la sesión 'initial' (el universo completo de pruebas)
    const baseMatch = { engagementId: engId, session: 'initial' };
    if (tabKey) baseMatch.tabKey = tabKey;
    const baseTotal = await Finding.countDocuments(baseMatch);

    const results = [];
    let cumulativeDetected = 0;
    let cumulativeBlocked = 0;
    let cumulativeTelemetry = 0;
    let cumulativeAlerted = 0;
    let cumulativeDetectedOnly = 0;

    for (const session of sessionList) {
      const matchFilter = { engagementId: engId, session };
      if (tabKey) matchFilter.tabKey = tabKey;

      const total = await Finding.countDocuments(matchFilter);

      const bySeverity = await Finding.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$severity', count: { $sum: 1 } } }
      ]);

      const detectionAgg = await Finding.aggregate([
        { $match: matchFilter },
        { $group: {
          _id: null,
          total: { $sum: 1 },
          detected: { $sum: { $cond: [{ $ne: ['$blueTeam.detectionStatus', 'none'] }, 1, 0] } },
          blocked: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'blocked'] }, 1, 0] } },
          telemetry: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'telemetry'] }, 1, 0] } },
          alerted: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'alerted'] }, 1, 0] } },
          detectedOnly: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'detected'] }, 1, 0] } }
        }}
      ]);

      const detection = detectionAgg[0] || { total: 0, detected: 0, blocked: 0, telemetry: 0, alerted: 0, detectedOnly: 0 };

      // Acumular detecciones por nivel a través de las sesiones
      cumulativeDetected += detection.detected;
      cumulativeBlocked += detection.blocked;
      cumulativeTelemetry += detection.telemetry;
      cumulativeAlerted += detection.alerted;
      cumulativeDetectedOnly += detection.detectedOnly;

      const byOutcome = await Finding.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$redTeam.outcome', count: { $sum: 1 } } }
      ]);

      const byTactic = await Finding.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$tacticRef.attackId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);

      results.push({
        session,
        total,
        bySeverity,
        detection: {
          total: detection.total,
          detected: detection.detected,
          blocked: detection.blocked,
          telemetry: detection.telemetry,
          alerted: detection.alerted,
          detectedOnly: detection.detectedOnly,
          detectionRate: detection.total > 0
            ? Math.round((detection.detected / detection.total) * 100) : 0,
          blockRate: detection.total > 0
            ? Math.round((detection.blocked / detection.total) * 100) : 0
        },
        // Tasas acumulativas: sobre el total base (initial)
        cumulative: {
          baseTotal,
          detected: cumulativeDetected,
          blocked: cumulativeBlocked,
          telemetry: cumulativeTelemetry,
          alerted: cumulativeAlerted,
          detectedOnly: cumulativeDetectedOnly,
          detectionRate: baseTotal > 0
            ? Math.round((cumulativeDetected / baseTotal) * 100) : 0,
          blockRate: baseTotal > 0
            ? Math.round((cumulativeBlocked / baseTotal) * 100) : 0
        },
        byOutcome,
        byTactic
      });
    }

    // Desglose por pestaña (byTab)
    const engagement = await Engagement.findById(engId).populate('engagementType');
    const tabLabels = {};
    if (engagement?.engagementType?.tabs) {
      for (const tab of engagement.engagementType.tabs) {
        tabLabels[tab.key] = tab.label;
      }
    }

    const tabBaseTotals = await Finding.aggregate([
      { $match: { engagementId: engId, session: 'initial' } },
      { $group: { _id: '$tabKey', total: { $sum: 1 } } }
    ]);
    const tabBaseMap = {};
    for (const t of tabBaseTotals) tabBaseMap[t._id] = t.total;

    const tabDetectionAgg = await Finding.aggregate([
      { $match: { engagementId: engId, session: { $in: sessionList } } },
      { $group: {
        _id: { tabKey: '$tabKey', session: '$session' },
        total: { $sum: 1 },
        detected: { $sum: { $cond: [{ $ne: ['$blueTeam.detectionStatus', 'none'] }, 1, 0] } },
        blocked: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'blocked'] }, 1, 0] } },
        telemetry: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'telemetry'] }, 1, 0] } },
        alerted: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'alerted'] }, 1, 0] } },
        detectedOnly: { $sum: { $cond: [{ $eq: ['$blueTeam.detectionStatus', 'detected'] }, 1, 0] } }
      }}
    ]);

    const tabKeys = [...new Set([...Object.keys(tabBaseMap), ...tabDetectionAgg.map(r => r._id.tabKey)])];

    const byTab = {};
    for (const tk of tabKeys) {
      const tabBase = tabBaseMap[tk] || 0;
      let cumDet = 0;
      let cumBlk = 0;
      let cumTel = 0;
      let cumAlt = 0;
      let cumDetOnly = 0;
      const tabSessions = [];

      for (const session of sessionList) {
        const row = tabDetectionAgg.find(r => r._id.tabKey === tk && r._id.session === session);
        const det = row ? row.detected : 0;
        const blk = row ? row.blocked : 0;
        const tel = row ? row.telemetry : 0;
        const alt = row ? row.alerted : 0;
        const detOnly = row ? row.detectedOnly : 0;
        const tot = row ? row.total : 0;
        cumDet += det;
        cumBlk += blk;
        cumTel += tel;
        cumAlt += alt;
        cumDetOnly += detOnly;

        tabSessions.push({
          session,
          total: tot,
          detected: det,
          blocked: blk,
          telemetry: tel,
          alerted: alt,
          detectedOnly: detOnly,
          cumulative: {
            baseTotal: tabBase,
            detected: cumDet,
            blocked: cumBlk,
            telemetry: cumTel,
            alerted: cumAlt,
            detectedOnly: cumDetOnly,
            detectionRate: tabBase > 0 ? Math.round((cumDet / tabBase) * 100) : 0,
            blockRate: tabBase > 0 ? Math.round((cumBlk / tabBase) * 100) : 0
          }
        });
      }

      byTab[tk] = {
        label: tabLabels[tk] || tk,
        baseTotal: tabBase,
        sessions: tabSessions
      };
    }

    res.json({ engagementId, baseTotal, sessions: results, byTab });
  } catch (error) {
    next(error);
  }
}

module.exports = { getStats, compareStats };