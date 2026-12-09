// Rutas de autenticacion
// Monta los endpoints de registro, login, refresh, logout y TOTP
// Cada ruta conecta un verbo HTTP + path con su controlador
const router = require('express').Router();
const authController = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { loginLimiter } = require('../middleware/rateLimiter');
const { User } = require('../models');

// ============================================================
// RUTAS PUBLICAS (no requieren autenticacion)
// ============================================================

// VULN-01: Registro protegido — solo admins pueden crear usuarios
// Excepcion: si no hay usuarios en la BD (bootstrap del primer admin)
router.post('/register', async (req, res, next) => {
  const count = await User.countDocuments();
  if (count === 0) return next();
  authenticateToken(req, res, (err) => {
    if (err) return next(err);
    authorize('admin')(req, res, next);
  });
}, authController.register);

// Login
// POST /api/auth/login
// Body: { username, password, totpCode? }
// loginLimiter: maximo 5 intentos en 15 minutos por IP
router.post('/login', loginLimiter, authController.login);

// Renovar access token
// POST /api/auth/refresh
// Body: { refreshToken }
router.post('/refresh', authController.refresh);

// ============================================================
// RUTAS PROTEGIDAS (requieren access token valido)
// ============================================================

// Cerrar sesion (invalida el refresh token)
// POST /api/auth/logout
// Headers: Authorization: Bearer <accessToken>
router.post('/logout', authenticateToken, authController.logout);

// Configurar TOTP — genera QR y secreto
// POST /api/auth/totp/setup
// Headers: Authorization: Bearer <accessToken>
router.post('/totp/setup', authenticateToken, authController.totpSetup);

// Verificar y activar TOTP
// POST /api/auth/totp/verify
// Headers: Authorization: Bearer <accessToken>
// Body: { token: "123456" }
router.post('/totp/verify', authenticateToken, authController.totpVerify);

// Desactivar TOTP propio
// POST /api/auth/totp/disable
// Headers: Authorization: Bearer <accessToken>
// Body: { password }
router.post('/totp/disable', authenticateToken, authController.totpDisable);

// Cambiar contraseña propia
// POST /api/auth/change-password
// Headers: Authorization: Bearer <accessToken>
// Body: { currentPassword, newPassword }
router.post('/change-password', authenticateToken, authController.changePassword);

// Obtener perfil del usuario actual
// GET /api/auth/profile
// Headers: Authorization: Bearer <accessToken>
router.get('/profile', authenticateToken, authController.getProfile);

module.exports = router;