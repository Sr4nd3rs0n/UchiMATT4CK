// Archivo central de configuracion
// Carga las variables de entorno y las exporta tipadas y validadas
// Asi el resto de la app usa config.jwt.secret en vez de process.env.JWT_SECRET
const dotenv = require('dotenv');

// Cargamos el archivo .env (debe ejecutarse antes de leer process.env)
dotenv.config();

const config = {

  // Entorno y puerto del servidor
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 4000,

  // Conexion a MongoDB
  mongo: {
    uri: process.env.MONGO_URI || 'mongodb://localhost:27017/uchimattack'
  },

  // Configuracion de JWT (tokens de autenticacion)
  jwt: {
    secret: process.env.JWT_SECRET,
    accessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
    refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d'
  },

  // Clave maestra de cifrado (para TOTP y tokens OAuth de Google)
  encryption: {
    masterKey: process.env.ENCRYPTION_MASTER_KEY
  },

  // Credenciales de Google OAuth
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI
  },

  // Rate limiting
  rateLimit: {
    login: {
      windowMs: parseInt(process.env.LOGIN_RATE_LIMIT_WINDOW_MS, 10) || 900000,  // 15 min
      max: parseInt(process.env.LOGIN_RATE_LIMIT_MAX, 10) || 5
    },
    api: {
      max: parseInt(process.env.API_RATE_LIMIT_MAX, 10) || 100
    }
  }
};

// ============================================================
// VALIDACION: comprobar que los secretos obligatorios existen
// ============================================================
// Si falta algun secreto critico, la app no arranca
// Es mejor fallar al inicio que funcionar sin seguridad
const requiredSecrets = ['jwt.secret', 'encryption.masterKey'];

for (const key of requiredSecrets) {
  // Navegamos el objeto config con la ruta (ej: 'jwt.secret' → config.jwt.secret)
  const value = key.split('.').reduce((obj, k) => obj?.[k], config);
  if (!value) {
    console.error(`ERROR: Variable de entorno no configurada para ${key}`);
    console.error('Revisa tu archivo .env y comparalo con .env.example');
    process.exit(1);
  }
}

module.exports = config;