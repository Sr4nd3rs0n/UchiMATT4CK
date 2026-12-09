// ============================================================
// APP.JS — Punto de configuracion de Express
// ============================================================
// Aqui se monta todo: middlewares globales, rutas y error handler
// Este archivo CONFIGURA la app pero NO la arranca (eso lo hace server.js)
// Esta separacion permite testear la app sin arrancar el servidor

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const { apiLimiter, inputSanitizer, errorHandler } = require('./middleware');

// Creamos la instancia de Express
const app = express();

// Trust proxy: nginx/reverse proxy delante de Express
app.set('trust proxy', 1);

// ============================================================
// MIDDLEWARES GLOBALES DE SEGURIDAD (se ejecutan en TODAS las peticiones)
// ============================================================

app.use(helmet({
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],                    // Solo recursos del propio origen
      scriptSrc: ["'self'"],                     // Sin inline scripts ni eval
      styleSrc: ["'self'", "'unsafe-inline'"],   // Estilos inline necesarios para Quasar
      imgSrc: ["'self'", 'data:', 'blob:'],      // Imagenes propias + data URIs para previews
      connectSrc: ["'self'", 'https://accounts.google.com'],  // APIs permitidas
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],                     // No plugins (Flash, Java...)
      frameAncestors: ["'none'"]                 // No se puede embeber en iframes
    }
  },
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// VULN-12: CORS seguro — en produccion exigir CORS_ORIGIN, no caer a localhost
const isProduction = process.env.NODE_ENV === 'production';
const corsOrigin = isProduction
  ? (process.env.CORS_ORIGIN?.split(',') || [])
  : ['http://localhost:8080', 'http://localhost:9000', 'https://localhost:8443', 'https://localhost:9000'];

if (isProduction && corsOrigin.length === 0) {
  console.warn('WARNING: CORS_ORIGIN no configurado en producción — ningún origen permitido');
}

app.use(cors({
  origin: corsOrigin,
  credentials: true,  // Permite enviar cookies (necesario para refresh token)
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],  // No PUT (usamos PATCH para updates parciales)
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// VULN-09: rate limiter ANTES del body parsing para prevenir DoS
app.use('/api/', apiLimiter);

// 3. Parseo del body — 2MB por defecto, 20MB solo para imágenes
app.use('/api/images', express.json({ limit: '20mb' }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// 4. Sanitizacion de entrada (nuestro middleware personalizado)
app.use(inputSanitizer);

// 6. Logging de peticiones HTTP
//    Morgan registra cada peticion: metodo, URL, status, tiempo de respuesta
//    En desarrollo formato legible ('dev'), en produccion formato combinado para logs
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ============================================================
// RUTAS DE LA API
// ============================================================
// Las crearemos en los proximos pasos
// Cada archivo de rutas se monta en su prefijo correspondiente
//
app.use('/api/auth', require('./routes/auth'));
app.use('/api/tactics', require('./routes/tactics'));
app.use('/api/techniques', require('./routes/techniques'));
app.use('/api/engagements', require('./routes/engagements'));
app.use('/api/engagements/:engagementId/findings', require('./routes/findings'));
app.use('/api/templates', require('./routes/templates'));
app.use('/api/sync', require('./routes/sync'));
app.use('/api/engagement-types', require('./routes/engagementTypes'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/users', require('./routes/users'));
app.use('/api/audit-logs', require('./routes/auditLogs'));
app.use('/api/search', require('./routes/search'));
app.use('/api/uploads', require('./routes/uploads'));
app.use('/api/images', require('./routes/images'));
app.use('/api/import-profiles', require('./routes/importProfiles'));
// app.use('/api/drive', require('./routes/drive'));

// ============================================================
// RUTA DE HEALTH CHECK
// ============================================================
// util para monitorizacion y para que Docker/Kubernetes sepan si la app esta viva
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'uchimattack',
    timestamp: new Date().toISOString()
  });
});

// ============================================================
// MANEJO DE RUTAS NO ENCONTRADAS
// ============================================================
// Si ninguna ruta coincide, devolvemos 404
app.use('/api/{*path}', (req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
});

// ============================================================
// ERROR HANDLER GLOBAL
// ============================================================
// DEBE ir al final, despues de todas las rutas
// Captura cualquier error que hayan pasado con next(error)
app.use(errorHandler);

module.exports = app;