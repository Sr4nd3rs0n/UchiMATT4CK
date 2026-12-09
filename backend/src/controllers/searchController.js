const Engagement = require('../models/Engagement');
const Finding = require('../models/Finding');
const User = require('../models/User');

// VULN-14: escapar caracteres regex del input del usuario
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/search?q=texto
 * Búsqueda global across engagements, findings, and users
 */
exports.search = async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || typeof q !== 'string' || q.trim().length < 2) {
      return res.json({ engagements: [], findings: [], users: [] });
    }

    const searchTerm = q.trim().slice(0, 200);
    const regex = new RegExp(escapeRegex(searchTerm), 'i');

    // VULN-15: obtener engagements del usuario para scoping
    const isAdmin = req.user.role === 'admin';
    let engagementFilter = {};
    if (!isAdmin) {
      const userEngagements = await Engagement.find({
        'team.userId': req.user._id
      }).select('_id').lean();
      const engagementIds = userEngagements.map(e => e._id);
      engagementFilter = { _id: { $in: engagementIds } };
    }

    // Parallel searches
    const [engagements, findings, users] = await Promise.all([
      // Engagements: name, client.name, scope (filtrado por membership)
      Engagement.find({
        ...engagementFilter,
        $or: [
          { name: regex },
          { 'client.name': regex },
          { scope: regex }
        ]
      })
        .select('name client.name status startDate endDate')
        .limit(10)
        .sort({ updatedAt: -1 })
        .lean(),

      // Findings: filtrado por engagements del usuario
      Finding.find({
        ...(!isAdmin ? { engagementId: { $in: (engagementFilter._id?.$in || []) } } : {}),
        $or: [
          { title: regex },
          { 'techniqueRef.attackId': regex },
          { 'techniqueRef.name': regex },
          { 'tacticRef.name': regex },
          { 'redTeam.procedure': regex },
          { 'redTeam.commands': regex },
          { 'redTeam.tools': regex },
          { 'blueTeam.detectionMethod': regex },
          { 'blueTeam.detectionGaps': regex },
          { recommendations: regex }
        ]
      })
        .select('title techniqueRef tacticRef severity engagementId redTeam.procedure redTeam.commands redTeam.tools blueTeam.detectionMethod blueTeam.detectionGaps recommendations')
        .limit(15)
        .sort({ updatedAt: -1 })
        .lean()
        .then(findings => findings.map(f => {
          const match = findMatchContext(f, searchTerm);
          return { ...f, matchField: match.field, matchSnippet: match.snippet };
        })),

      // Users: username, email (admin only)
      isAdmin
        ? User.find({
            $or: [
              { username: regex },
              { email: regex }
            ]
          })
            .select('username email role active')
            .limit(10)
            .sort({ updatedAt: -1 })
            .lean()
        : Promise.resolve([])
    ]);

    res.json({ engagements, findings, users });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: 'Error en la búsqueda' });
  }
};

function findMatchContext (finding, term) {
  const re = new RegExp(escapeRegex(term), 'i');
  const fields = [
    { key: 'title', label: 'Título', val: finding.title },
    { key: 'techniqueRef', label: 'Técnica', val: `${finding.techniqueRef?.attackId || ''} ${finding.techniqueRef?.name || ''}` },
    { key: 'tacticRef', label: 'Táctica', val: finding.tacticRef?.name },
    { key: 'redTeam.procedure', label: 'Procedimiento', val: finding.redTeam?.procedure },
    { key: 'redTeam.commands', label: 'Comandos', val: finding.redTeam?.commands },
    { key: 'redTeam.tools', label: 'Herramientas', val: (finding.redTeam?.tools || []).join(', ') },
    { key: 'blueTeam.detectionMethod', label: 'Método Detección', val: finding.blueTeam?.detectionMethod },
    { key: 'blueTeam.detectionGaps', label: 'Gaps Detección', val: finding.blueTeam?.detectionGaps },
    { key: 'recommendations', label: 'Recomendaciones', val: finding.recommendations }
  ];

  for (const f of fields) {
    if (!f.val) continue;
    const plain = f.val.replace(/<[^>]+>/g, '');
    const match = re.exec(plain);
    if (match) {
      const start = Math.max(0, match.index - 40);
      const end = Math.min(plain.length, match.index + term.length + 40);
      const snippet = (start > 0 ? '…' : '') + plain.slice(start, end).trim() + (end < plain.length ? '…' : '');
      return { field: f.label, snippet };
    }
  }
  return { field: null, snippet: null };
}
