// Controlador de tacticas ATT&CK
// Endpoints de solo lectura — las tacticas se cargan via sync desde MITRE
// Solo usuarios autenticados pueden consultar
const { Tactic } = require('../models');

// ============================================================
// GET /api/tactics — Listar todas las tacticas
// ============================================================
// Devuelve las tacticas ordenadas por attackId (TA0001, TA0002...)
// Soporta filtro por matriz (?matrix=enterprise)
async function list(req, res, next) {
  try {
    const filter = {};

    // Filtro opcional por matriz (enterprise, mobile, ics)
    if (req.query.matrix) {
      filter.matrix = req.query.matrix;
    }

    const tactics = await Tactic.find(filter)
      .sort({ attackId: 1 })
      .lean();  // .lean() devuelve objetos planos (mas rapido, sin metodos de Mongoose)

    res.json({
      count: tactics.length,
      tactics
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/tactics/:attackId — Obtener una tactica por su ID
// ============================================================
// Ejemplo: GET /api/tactics/TA0001
// Devuelve la tactica con todas sus tecnicas asociadas
async function getById(req, res, next) {
  try {
    const tactic = await Tactic.findOne({
      attackId: req.params.attackId.toUpperCase()
    }).lean();

    if (!tactic) {
      return res.status(404).json({
        error: `Tactica ${req.params.attackId} no encontrada`
      });
    }

    // Cargar las tecnicas que pertenecen a esta tactica
    // tacticRefs es un array, asi que buscamos tacticas que contengan este attackId
    const { Technique } = require('../models');
    const techniques = await Technique.find({
      'tacticRefs': tactic.attackId
    })
      .sort({ attackId: 1 })
      .lean();

    res.json({
      ...tactic,
      techniques
    });

  } catch (error) {
    next(error);
  }
}

module.exports = { list, getById };