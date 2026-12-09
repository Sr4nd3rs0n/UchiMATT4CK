const { ImportProfile } = require('../models');

async function list(req, res, next) {
  try {
    const profiles = await ImportProfile.find({ createdBy: req.user._id })
      .sort({ name: 1 })
      .lean();
    res.json(profiles);
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const { name, mapping } = req.body;

    if (!name || !mapping || typeof mapping !== 'object') {
      return res.status(400).json({ error: 'Se requiere "name" y "mapping"' });
    }

    const profile = await ImportProfile.findOneAndUpdate(
      { createdBy: req.user._id, name },
      { mapping },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(201).json(profile);
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    const result = await ImportProfile.deleteOne({
      _id: req.params.id,
      createdBy: req.user._id
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Perfil no encontrado' });
    }

    res.json({ message: 'Perfil eliminado' });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, create, remove };
