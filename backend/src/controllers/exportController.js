const Finding = require('../models/Finding');
const Engagement = require('../models/Engagement');
const yaml = require('js-yaml');

/**
 * GET /api/engagements/:engagementId/findings/export?format=csv|json|yaml
 * Exportar findings de un engagement en CSV, JSON o YAML
 */
exports.exportFindings = async (req, res) => {
  try {
    const { engagementId } = req.params;
    const format = (req.query.format || 'csv').toLowerCase();

    // Verificar que el engagement existe
    const engagement = await Engagement.findById(engagementId).lean();
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement no encontrado' });
    }

    // Build session label map from engagement.tabSessions
    const sessionLabelMap = { initial: 'Initial Execution' };
    if (engagement.tabSessions) {
      for (const tabSess of Object.values(engagement.tabSessions)) {
        if (Array.isArray(tabSess)) {
          for (const s of tabSess) {
            if (s.key && !sessionLabelMap[s.key]) sessionLabelMap[s.key] = s.label;
          }
        }
      }
    }

    // Obtener todos los findings del engagement
    const findings = await Finding.find({ engagementId })
      .sort({ createdAt: -1 })
      .lean();

    const exportData = {
      engagement: {
        name: engagement.name,
        client: engagement.client?.name || '',
        status: engagement.status,
        startDate: engagement.startDate,
        endDate: engagement.endDate
      },
      exportedAt: new Date().toISOString(),
      totalFindings: findings.length,
      findings: findings.map(f => flattenFinding(f, sessionLabelMap))
    };

    if (format === 'json') {
      const filename = sanitizeFilename(engagement.name) + '_findings.json';
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(JSON.stringify(exportData, null, 2));
    }

    if (format === 'yaml' || format === 'yml') {
      const filename = sanitizeFilename(engagement.name) + '_findings.yaml';
      res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(yaml.dump(exportData, { lineWidth: -1, noRefs: true }));
    }

    // Exportar como CSV
    const csvRows = [];
    const headers = [
      'Titulo',
      'Tecnica ATT&CK',
      'Nombre Tecnica',
      'Tactica',
      'Severidad',
      'Estado',
      'Tab',
      'Sesion',
      'Nombre Sesion',
      'Resultado Red Team',
      'Herramientas',
      'Estado Deteccion',
      'Metodo Deteccion',
      'Tiempo Deteccion',
      'Tiempo Respuesta',
      'Gaps Deteccion',
      'Recomendaciones',
      'Carry Over',
      'Fecha Creacion'
    ];
    csvRows.push(headers.join(','));

    for (const f of findings) {
      const row = [
        escapeCsv(f.title),
        escapeCsv(f.techniqueRef?.attackId || ''),
        escapeCsv(f.techniqueRef?.name || ''),
        escapeCsv(f.tacticRef?.name || ''),
        escapeCsv(f.severity),
        escapeCsv(f.status || ''),
        escapeCsv(f.tabKey || ''),
        escapeCsv(f.session || ''),
        escapeCsv(sessionLabelMap[f.session] || f.session || ''),
        escapeCsv(f.redTeam?.outcome || ''),
        escapeCsv((f.redTeam?.tools || []).join('; ')),
        escapeCsv(f.blueTeam?.detectionStatus || 'none'),
        escapeCsv(f.blueTeam?.detectionMethod || ''),
        escapeCsv(f.blueTeam?.timeToDetect || ''),
        escapeCsv(f.blueTeam?.timeToRespond || ''),
        escapeCsv(f.blueTeam?.detectionGaps || ''),
        escapeCsv(f.recommendations || ''),
        f.carryOver ? 'Si' : 'No',
        escapeCsv(f.createdAt ? new Date(f.createdAt).toISOString() : '')
      ];
      csvRows.push(row.join(','));
    }

    const filename = sanitizeFilename(engagement.name) + '_findings.csv';
    // BOM UTF-8 para que Excel abra bien los acentos
    const bom = '﻿';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(bom + csvRows.join('\n'));

  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Error exportando findings' });
  }
};

function flattenFinding (f, sessionLabelMap) {
  return {
    title: f.title,
    techniqueId: f.techniqueRef?.attackId || null,
    techniqueName: f.techniqueRef?.name || null,
    tacticId: f.tacticRef?.attackId || null,
    tacticName: f.tacticRef?.name || null,
    severity: f.severity,
    status: f.status || null,
    tabKey: f.tabKey || null,
    session: f.session || null,
    sessionLabel: sessionLabelMap?.[f.session] || f.session || null,
    carryOver: f.carryOver || false,
    redTeam: {
      outcome: f.redTeam?.outcome || null,
      tools: f.redTeam?.tools || [],
      procedure: f.redTeam?.procedure || '',
      commands: f.redTeam?.commands || ''
    },
    blueTeam: {
      detectionStatus: f.blueTeam?.detectionStatus || 'none',
      detectionMethod: f.blueTeam?.detectionMethod || '',
      timeToDetect: f.blueTeam?.timeToDetect || '',
      timeToRespond: f.blueTeam?.timeToRespond || '',
      detectionGaps: f.blueTeam?.detectionGaps || ''
    },
    recommendations: f.recommendations || '',
    createdAt: f.createdAt,
    updatedAt: f.updatedAt
  };
}

function escapeCsv (value) {
  if (value == null) return '';
  const str = String(value).replace(/\r?\n/g, ' ');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function sanitizeFilename (name) {
  return (name || 'export')
    .replace(/[^a-zA-Z0-9_\-. ]/g, '_')
    .replace(/\s+/g, '_')
    .substring(0, 100);
}
