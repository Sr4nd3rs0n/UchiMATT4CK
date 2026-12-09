// Middleware de rate limiting
// Limita el numero de peticiones por IP y por usuario
// Protege contra ataques de fuerza bruta y DDoS basico
const rateLimit = require('express-rate-limit');
const config = require('../config');

// ============================================================
// loginLimiter: rate limit estricto para el endpoint de login
// ============================================================
// Maximo 5 intentos en 15 minutos por IP
// Esto se suma al bloqueo de cuenta del modelo User (que cuenta por usuario)
// Asi protegemos tanto por IP como por usuario
const loginLimiter = rateLimit({
  windowMs: config.rateLimit.login.windowMs,  // 15 minutos
  max: config.rateLimit.login.max,            // 5 intentos

  // Mensaje cuando se excede el limite
  message: {
    error: 'Demasiados intentos de login. Intentalo de nuevo en 15 minutos.'
  },

  // Enviamos headers estandar para que el cliente sepa cuantos intentos le quedan
  standardHeaders: true,   // RateLimit-* headers (RFC draft)
  legacyHeaders: false,    // No enviar X-RateLimit-* (obsoleto)

  // Usamos la IP como identificador
  // En produccion detras de un proxy (nginx), hay que configurar trust proxy
  keyGenerator: (req) => req.ip,
    validate: { keyGeneratorIpFallback: false }
});

// ============================================================
// apiLimiter: rate limit general para toda la API
// ============================================================
// Maximo 100 peticiones por minuto por usuario autenticado
// Mas permisivo que el login, pero evita abuso
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,                    // 1 minuto
  max: config.rateLimit.api.max,           // 100 peticiones

  message: {
    error: 'Demasiadas peticiones. Espera un momento.'
  },

  standardHeaders: true,
  legacyHeaders: false,

  // VULN-07: usar _id (Mongoose) en vez de id, y contar TODAS las peticiones
  keyGenerator: (req) => {
    return req.user?._id?.toString() || req.ip;
  },
  validate: { keyGeneratorIpFallback: false },

  skipFailedRequests: false
});

module.exports = {
  loginLimiter,
  apiLimiter
};