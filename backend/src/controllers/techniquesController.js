// Controlador de tecnicas ATT&CK
// Endpoints de solo lectura — las tecnicas se cargan via sync desde MITRE
// Incluye busqueda por tactica, plataforma y texto libre
const { Technique, Tactic } = require('../models');

// ============================================================
// GET /api/techniques — Listar tecnicas con filtros
// ============================================================
// Soporta multiples filtros via query string:
//   ?tactic=TA0001        — tecnicas de una tactica especifica
//   ?platform=Windows     — tecnicas por plataforma
//   ?search=phishing      — busqueda en nombre y descripcion
//   ?parent=true/false    — solo padres o solo sub-tecnicas
//   ?page=1&limit=50      — paginacion
async function list(req, res, next) {
  try {
    const filter = {};
    const { tactic, platform, search, parent, page = 1, limit = 50 } = req.query;

    // Filtro por tactica
    if (tactic) {
      filter.tacticRefs = tactic.toUpperCase();
    }

    // Filtro por plataforma
    if (platform) {
      filter.platforms = platform;
    }

    // Busqueda por texto en nombre y descripcion
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },          // Case-insensitive
        { description: { $regex: search, $options: 'i' } },
        { attackId: { $regex: search, $options: 'i' } }
      ];
    }

    // Filtro: solo tecnicas padre o solo sub-tecnicas
    if (parent === 'true') {
      filter.parentTechnique = null;
    } else if (parent === 'false') {
      filter.parentTechnique = { $ne: null };
    }

    // Paginacion
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(500, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    // Ejecutar query con paginacion
    const [techniques, total] = await Promise.all([
      Technique.find(filter)
        .sort({ attackId: 1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Technique.countDocuments(filter)
    ]);

    res.json({
      count: techniques.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      techniques
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/techniques/:attackId — Obtener una tecnica por ID
// ============================================================
// Ejemplo: GET /api/techniques/T1566
// Incluye sub-tecnicas si es una tecnica padre
async function getById(req, res, next) {
  try {
    const technique = await Technique.findOne({
      attackId: req.params.attackId.toUpperCase()
    }).lean();

    if (!technique) {
      return res.status(404).json({
        error: `Tecnica ${req.params.attackId} no encontrada`
      });
    }

    // Si es tecnica padre, cargar sus sub-tecnicas
    let subTechniques = [];
    if (!technique.parentTechnique) {
      subTechniques = await Technique.find({
        parentTechnique: technique.attackId
      })
        .sort({ attackId: 1 })
        .lean();
    }

    // Cargar nombres de las tacticas asociadas
    const tactics = await Tactic.find({
      attackId: { $in: technique.tacticRefs }
    })
      .select('attackId name')
      .lean();

    res.json({
      ...technique,
      subTechniques,
      tactics
    });

  } catch (error) {
    next(error);
  }
}

module.exports = { list, getById };