// Controlador de gestión de usuarios (panel admin)
// CRUD completo: listar, crear, actualizar, desactivar/reactivar, reset password
const { User, AuditLog } = require('../models');
const {
  createUserSchema,
  updateUserSchema,
  resetPasswordSchema
} = require('../validators/user');
const logger = require('../config/logger');

// ============================================================
// GET /api/users — Listar todos los usuarios
// ============================================================
async function list(req, res, next) {
  try {
    const users = await User.find()
      .select('-passwordHash -totpSecret -refreshToken -google -__v')
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/users/:id — Obtener un usuario por ID
// ============================================================
async function getById(req, res, next) {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json(user.toJSON());
  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/users — Crear un nuevo usuario
// ============================================================
async function create(req, res, next) {
  try {
    const data = createUserSchema.parse(req.body);

    // Comprobar duplicados
    const existing = await User.findOne({
      $or: [
        { username: data.username },
        { email: data.email }
      ]
    });

    if (existing) {
      return res.status(409).json({
        error: 'Ya existe un usuario con ese username o email'
      });
    }

    const user = new User({
      username: data.username,
      email: data.email,
      passwordHash: data.password,
      role: data.role
    });

    await user.save();

    await AuditLog.logEvent({
      action: 'user_create',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: user._id,
      resourceType: 'user',
      details: { createdUser: user.username, role: user.role },
      result: 'success'
    });

    logger.info(`Admin ${req.user.username} creó usuario: ${user.username} [${user.role}]`);

    res.status(201).json({
      message: 'Usuario creado correctamente',
      user: user.toJSON()
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// PATCH /api/users/:id — Actualizar usuario (rol, email, active)
// ============================================================
async function update(req, res, next) {
  try {
    const data = updateUserSchema.parse(req.body);
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // No permitir que un admin se desactive a sí mismo
    if (data.active === false && user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        error: 'No puedes desactivar tu propia cuenta'
      });
    }

    // No permitir que un admin se quite el rol admin a sí mismo
    if (data.role && data.role !== 'admin' && user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        error: 'No puedes cambiar tu propio rol de administrador'
      });
    }

    // Si cambia el email, comprobar que no esté en uso
    if (data.email && data.email !== user.email) {
      const emailExists = await User.findOne({ email: data.email, _id: { $ne: user._id } });
      if (emailExists) {
        return res.status(409).json({ error: 'Ese email ya está en uso' });
      }
    }

    // Aplicar cambios
    if (data.email !== undefined) user.email = data.email;
    if (data.role !== undefined) user.role = data.role;
    if (data.active !== undefined) user.active = data.active;

    await user.save();

    await AuditLog.logEvent({
      action: 'user_update',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: user._id,
      resourceType: 'user',
      details: { changes: data },
      result: 'success'
    });

    logger.info(`Admin ${req.user.username} actualizó usuario: ${user.username}`);

    res.json({
      message: 'Usuario actualizado correctamente',
      user: user.toJSON()
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/users/:id/reset-password — Reset de contraseña por admin
// ============================================================
async function resetPassword(req, res, next) {
  try {
    const data = resetPasswordSchema.parse(req.body);
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    user.passwordHash = data.newPassword;
    user.passwordChangedAt = new Date();
    user.refreshToken = null;
    user.failedAttempts = 0;
    user.lockedUntil = null;

    await user.save();

    await AuditLog.logEvent({
      action: 'password_reset',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: user._id,
      resourceType: 'user',
      details: { targetUser: user.username },
      result: 'success'
    });

    logger.info(`Admin ${req.user.username} reseteó password de: ${user.username}`);

    res.json({ message: 'Contraseña reseteada correctamente' });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/users/:id/reset-totp — Desactivar TOTP de un usuario
// ============================================================
async function resetTotp(req, res, next) {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    if (!user.totpEnabled) {
      return res.status(400).json({ error: 'El usuario no tiene TOTP activado' });
    }

    user.totpEnabled = false;
    user.totpSecret = null;
    await user.save();

    await AuditLog.logEvent({
      action: 'totp_reset',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: user._id,
      resourceType: 'user',
      details: { targetUser: user.username },
      result: 'success'
    });

    logger.info(`Admin ${req.user.username} reseteó TOTP de: ${user.username}`);

    res.json({ message: 'TOTP desactivado correctamente' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  list,
  getById,
  create,
  update,
  resetPassword,
  resetTotp
};
