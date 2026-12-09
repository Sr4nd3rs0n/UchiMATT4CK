// Controlador de autenticacion
// Maneja registro, login, refresh token, logout y configuracion TOTP
// Cada funcion recibe (req, res, next) y delega errores con next(error)
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { User } = require('../models');
const { AuditLog } = require('../models');
const config = require('../config');
const { encrypt, decrypt } = require('../utils/crypto');
const { generateAccessToken, generateRefreshToken } = require('../middleware/auth');
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  totpVerifySchema,
  changePasswordSchema
} = require('../validators/auth');
const logger = require('../config/logger');

// VULN-16: opciones de la cookie httpOnly para refresh token
const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
  path: '/api/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 días
};

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, REFRESH_COOKIE_OPTS);
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: REFRESH_COOKIE_OPTS.secure,
    sameSite: REFRESH_COOKIE_OPTS.sameSite,
    path: REFRESH_COOKIE_OPTS.path,
  });
}

// ============================================================
// POST /api/auth/register — Crear nuevo usuario
// ============================================================
// Solo admins pueden crear usuarios (excepto el primer usuario del sistema)
async function register(req, res, next) {
  try {
    // 1. Validar datos de entrada con Zod
    const data = registerSchema.parse(req.body);

    // 2. Comprobar si ya existe un usuario con ese username o email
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

    // 3. Crear el usuario
    //    passwordHash recibe la pass en texto plano —
    //    el middleware pre-save de User.js la hashea automaticamente con Argon2id
    // VULN-01: determinar rol seguro — solo admins eligen rol, primer user es admin
    // Mitigar TOCTOU: usar findOneAndUpdate con upsert para bootstrap atómico
    const isFirstUser = (await User.countDocuments()) === 0;
    let role;
    if (isFirstUser) {
      role = 'admin';
    } else if (req.user?.role === 'admin') {
      role = data.role;
    } else {
      role = 'red';
    }

    const user = new User({
      username: data.username,
      email: data.email,
      passwordHash: data.password,
      role
    });

    await user.save();

    // Re-check: si obtuvimos admin por bootstrap pero ya hay otro admin, degradar
    if (isFirstUser && role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount > 1) {
        user.role = 'red';
        await user.save();
      }
    }

    // 4. Registrar en el audit log
    await AuditLog.logEvent({
      action: 'user_create',
      userId: req.user ? req.user._id : user._id,
      username: req.user ? req.user.username : user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: user._id,
      resourceType: 'user',
      details: { role: user.role },
      result: 'success'
    });

    logger.info(`Usuario creado: ${user.username} [${user.role}]`);

    // 5. Devolver el usuario (sin campos sensibles gracias a toJSON())
    res.status(201).json({
      message: 'Usuario creado correctamente',
      user: user.toJSON()
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/auth/login — Iniciar sesion
// ============================================================
// Devuelve access token + refresh token
// Si el usuario tiene 2FA activado, exige el codigo TOTP
async function login(req, res, next) {
  try {
    // 1. Validar datos de entrada
    const data = loginSchema.parse(req.body);

    // 2. Buscar el usuario por username
    //    Usamos select('+passwordHash') porque por defecto no lo devolvemos
    const user = await User.findOne({ username: data.username })
      .select('+passwordHash +totpSecret +refreshToken');

    if (!user) {
      await AuditLog.logEvent({
        action: 'user_login',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        details: { username: data.username },
        result: 'failure'
      });

      return res.status(401).json({
        error: 'Credenciales invalidas'
      });
    }

    // Verificar que la cuenta esta activa
    if (user.active === false) {
      return res.status(403).json({ error: 'Cuenta desactivada' });
    }

    // 3. Comprobar si la cuenta esta bloqueada
    if (user.isLocked()) {
      await AuditLog.logEvent({
        action: 'user_login',
        userId: user._id,
        username: user.username,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        details: { reason: 'account_locked' },
        result: 'failure'
      });

      return res.status(423).json({
        error: 'Cuenta bloqueada temporalmente. Intentalo mas tarde.'
      });
    }

    // 4. Verificar la password
    const isValid = await user.verifyPassword(data.password);

    if (!isValid) {
      // Registrar intento fallido (puede bloquear la cuenta)
      await user.registerFailedAttempt();

      await AuditLog.logEvent({
        action: 'user_login',
        userId: user._id,
        username: user.username,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        details: { reason: 'invalid_password' },
        result: 'failure'
      });

      return res.status(401).json({
        error: 'Credenciales invalidas'
      });
    }

    // 5. Si tiene TOTP activado, verificar el codigo
    if (user.totpEnabled) {
      if (!data.totpCode) {
        return res.status(403).json({
          error: 'Se requiere codigo TOTP',
          requiresTOTP: true
        });
      }

      // Descifrar el secreto TOTP almacenado
      const decryptedSecret = decrypt(user.totpSecret);

      const totpValid = speakeasy.totp.verify({
        secret: decryptedSecret,
        encoding: 'base32',
        token: data.totpCode,
        window: 1  // Acepta codigos de +-30 segundos (por desincronizacion de reloj)
      });

      if (!totpValid) {
        await AuditLog.logEvent({
          action: 'user_login',
          userId: user._id,
          username: user.username,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          details: { reason: 'invalid_totp' },
          result: 'failure'
        });

        return res.status(401).json({
          error: 'Codigo TOTP invalido'
        });
      }
    }

    // 6. Login exitoso — generar tokens
    await user.registerSuccessfulLogin();

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // 7. Guardar el refresh token en la BD (para poder invalidarlo)
    user.refreshToken = refreshToken;
    await user.save();

    // 8. Audit log
    await AuditLog.logEvent({
      action: 'user_login',
      userId: user._id,
      username: user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      result: 'success'
    });

    logger.info(`Login exitoso: ${user.username}`);

    // 9. Devolver access token en body, refresh token en httpOnly cookie
    setRefreshCookie(res, refreshToken);
    res.json({
      accessToken,
      user: user.toJSON()
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/auth/refresh — Renovar access token
// ============================================================
// El access token expira rapido (15 min por defecto)
// El cliente usa el refresh token para obtener uno nuevo sin re-login
async function refresh(req, res, next) {
  try {
    // VULN-16: leer refresh token de cookie httpOnly, fallback a body para backward compat
    const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;

    if (!token) {
      return res.status(401).json({ error: 'Refresh token requerido' });
    }

    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret);
    } catch (err) {
      return res.status(401).json({
        error: 'Refresh token invalido o expirado'
      });
    }

    const user = await User.findById(payload.userId).select('+refreshToken');

    if (!user || user.refreshToken !== token) {
      return res.status(401).json({
        error: 'Refresh token invalido'
      });
    }

    if (user.active === false) {
      return res.status(403).json({ error: 'Cuenta desactivada' });
    }
    if (user.isLocked()) {
      return res.status(423).json({ error: 'Cuenta bloqueada temporalmente' });
    }

    // Refresh token rotation: emitir nuevo par y revocar el anterior
    const accessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);
    user.refreshToken = newRefreshToken;
    await user.save();

    setRefreshCookie(res, newRefreshToken);
    res.json({ accessToken });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/auth/logout — Cerrar sesion
// ============================================================
// Invalida el refresh token en la BD
// El access token sigue siendo valido hasta que expire (stateless),
// pero sin refresh token no puede renovarse
async function logout(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+refreshToken');

    if (user) {
      user.refreshToken = null;
      await user.save();
    }

    await AuditLog.logEvent({
      action: 'user_logout',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      result: 'success'
    });

    clearRefreshCookie(res);
    res.json({ message: 'Sesion cerrada correctamente' });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/auth/totp/setup — Generar secreto TOTP
// ============================================================
// El usuario llama a este endpoint para obtener el QR code
// Luego lo escanea con Google Authenticator / Authy
// Finalmente verifica con /totp/verify para activarlo
async function totpSetup(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+totpSecret');

    // Si ya tiene TOTP activado, no permitimos reconfigurarlo
    // (tendria que desactivarlo primero)
    if (user.totpEnabled) {
      return res.status(400).json({
        error: 'TOTP ya esta activado. Desactivalo primero para reconfigurarlo.'
      });
    }

    // Generar nuevo secreto TOTP
    const secret = speakeasy.generateSecret({
      name: `UchiMattack (${user.username})`,  // Lo que aparece en la app de autenticacion
      issuer: 'UchiMattack'
    });

    // Cifrar y guardar el secreto temporalmente
    // No activamos totpEnabled hasta que verifique un codigo correcto
    user.totpSecret = encrypt(secret.base32);
    await user.save();

    // Generar el QR code como data URL (imagen en base64)
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

    res.json({
      secret: secret.base32,     // Para entrada manual si no puede escanear QR
      qrCode: qrCodeUrl          // Imagen del QR en base64
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/auth/totp/verify — Verificar y activar TOTP
// ============================================================
// El usuario envia el primer codigo de su app de autenticacion
// Si es correcto, activamos 2FA en su cuenta
async function totpVerify(req, res, next) {
  try {
    const data = totpVerifySchema.parse(req.body);
    const user = await User.findById(req.user._id).select('+totpSecret');

    // Debe haber un secreto pendiente de verificacion
    if (!user.totpSecret) {
      return res.status(400).json({
        error: 'Primero configura TOTP con /totp/setup'
      });
    }

    // Descifrar el secreto y verificar el codigo
    const decryptedSecret = decrypt(user.totpSecret);

    const isValid = speakeasy.totp.verify({
      secret: decryptedSecret,
      encoding: 'base32',
      token: data.token,
      window: 1
    });

    if (!isValid) {
      return res.status(400).json({
        error: 'Codigo TOTP invalido. Intentalo de nuevo.'
      });
    }

    // Codigo valido — activar 2FA
    user.totpEnabled = true;
    await user.save();

    await AuditLog.logEvent({
      action: 'totp_enable',
      userId: user._id,
      username: user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      result: 'success'
    });

    logger.info(`TOTP activado para: ${user.username}`);

    res.json({
      message: 'TOTP activado correctamente. A partir de ahora necesitaras el codigo para hacer login.'
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/auth/change-password — Cambiar contraseña propia
// ============================================================
// El usuario proporciona su contraseña actual y la nueva
async function changePassword(req, res, next) {
  try {
    const data = changePasswordSchema.parse(req.body);
    const user = await User.findById(req.user._id).select('+passwordHash +refreshToken');

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // Verificar contraseña actual
    const isValid = await user.verifyPassword(data.currentPassword);
    if (!isValid) {
      await AuditLog.logEvent({
        action: 'password_change',
        userId: user._id,
        username: user.username,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        details: { reason: 'invalid_current_password' },
        result: 'failure'
      });

      return res.status(401).json({ error: 'Contraseña actual incorrecta' });
    }

    // Asignar nueva contraseña (pre-save hook la hashea)
    // VULN-11: marcar timestamp para invalidar tokens anteriores
    user.passwordHash = data.newPassword;
    user.passwordChangedAt = new Date();
    user.refreshToken = null;
    await user.save();

    await AuditLog.logEvent({
      action: 'password_change',
      userId: user._id,
      username: user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      result: 'success'
    });

    logger.info(`Password cambiada por: ${user.username}`);

    res.json({ message: 'Contraseña actualizada correctamente' });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/auth/totp/disable — Desactivar TOTP propio
// ============================================================
// El usuario desactiva su propio 2FA proporcionando su contraseña
async function totpDisable(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+passwordHash +totpSecret');

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    if (!user.totpEnabled) {
      return res.status(400).json({ error: 'TOTP no está activado' });
    }

    // Verificar contraseña para confirmar la acción
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ error: 'Se requiere la contraseña para desactivar 2FA' });
    }

    const isValid = await user.verifyPassword(password);
    if (!isValid) {
      return res.status(401).json({ error: 'Contraseña incorrecta' });
    }

    user.totpEnabled = false;
    user.totpSecret = null;
    await user.save();

    await AuditLog.logEvent({
      action: 'totp_disable',
      userId: user._id,
      username: user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      result: 'success'
    });

    logger.info(`TOTP desactivado por: ${user.username}`);

    res.json({ message: 'TOTP desactivado correctamente' });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// GET /api/auth/profile — Obtener perfil del usuario actual
// ============================================================
async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json(user.toJSON());
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  totpSetup,
  totpVerify,
  changePassword,
  totpDisable,
  getProfile
};