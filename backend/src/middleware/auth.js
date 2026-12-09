// Middleware de autenticacion JWT
// Verifica que cada peticion protegida lleve un token valido
// y adjunta los datos del usuario a req.user
const jwt = require('jsonwebtoken');
const config = require('../config');
const { User } = require('../models');

// ============================================================
// authenticateToken: verifica el JWT en cada peticion
// ============================================================
// El token viaja en el header Authorization: Bearer <token>
// Si es valido, carga el usuario y lo pone en req.user
// Si no, devuelve 401
async function authenticateToken(req, res, next) {
  try {
    // Extraemos el token del header Authorization
    const authHeader = req.headers['authorization'];

    // El formato es "Bearer eyJhbGciOi..."
    // Separamos por espacio y nos quedamos con la segunda parte
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'Token de acceso requerido' });
    }

    // Verificamos y decodificamos el token
    // jwt.verify() lanza una excepcion si el token es invalido o ha expirado
    const decoded = jwt.verify(token, config.jwt.secret);

    // Buscamos el usuario en la BD para confirmar que sigue existiendo
    // y que no ha sido eliminado o desactivado desde que se emitio el token
    // .select('-passwordHash') excluye el hash de la contrasenya de la consulta
    const user = await User.findById(decoded.userId).select('-passwordHash');

    if (!user) {
      return res.status(401).json({ error: 'Usuario no encontrado' });
    }

    // VULN-05: rechazar refresh tokens usados como access tokens
    // Los tokens sin claim 'type' se aceptan por backward compatibility
    if (decoded.type && decoded.type !== 'access') {
      return res.status(401).json({ error: 'Se requiere un access token' });
    }

    // Comprobamos que la cuenta no este bloqueada
    if (user.isLocked()) {
      return res.status(403).json({ error: 'Cuenta bloqueada temporalmente' });
    }

    // VULN-10: verificar que la cuenta esta activa
    if (user.active === false) {
      return res.status(403).json({ error: 'Cuenta desactivada' });
    }

    // VULN-11: invalidar tokens emitidos antes de un cambio de password
    if (user.passwordChangedAt && decoded.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
      return res.status(401).json({ error: 'Token invalidado por cambio de contraseña' });
    }

    // Adjuntamos el usuario a la request para que los controladores lo usen
    // A partir de aqui, cualquier controlador puede hacer req.user.id, req.user.role, etc.
    req.user = user;
    next();

  } catch (error) {
    // Si jwt.verify() falla, el error lo captura el errorHandler global
    next(error);
  }
}

// ============================================================
// generateAccessToken: crea un JWT de corta duracion
// ============================================================
// Se usa en login y en refresh
// Contiene solo el userId y el role (minima informacion necesaria)
function generateAccessToken(user) {
  return jwt.sign(
    {
      userId: user._id,
      role: user.role,
      type: 'access'
    },
    config.jwt.secret,
    { expiresIn: config.jwt.accessExpiry }  // 15 minutos por defecto
  );
}

// ============================================================
// generateRefreshToken: crea un token de larga duracion
// ============================================================
// Se envia como httpOnly cookie (no accesible desde JavaScript del navegador)
// Permite obtener un nuevo access token sin volver a hacer login
function generateRefreshToken(user) {
  return jwt.sign(
    { userId: user._id, type: 'refresh' },
    config.jwt.secret,
    { expiresIn: config.jwt.refreshExpiry }  // 7 dias por defecto
  );
}

module.exports = {
  authenticateToken,
  generateAccessToken,
  generateRefreshToken
};