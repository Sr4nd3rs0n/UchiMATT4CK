// Middleware global de manejo de errores
// Express lo reconoce como error handler porque tiene 4 parametros (err, req, res, next)
// Captura cualquier error que ocurra en los controladores o en otros middlewares
// y devuelve una respuesta JSON consistente sin filtrar datos internos
const logger = require('../config/logger');

function errorHandler(err, req, res, next) {
  // Logueamos el error completo (con stack trace) para depuracion interna
  // Pero NUNCA enviamos el stack trace al cliente (podria revelar rutas internas)
  logger.error('Error no controlado:', {
    message: err.message,
    stack: err.stack,
    method: req.method,
    path: req.path,
    ip: req.ip,
    userId: req.user?.id || 'anonymous'
  });

  // Errores de validacion de Mongoose (campos requeridos, formato incorrecto...)
  if (err.name === 'ValidationError') {
    // Extraemos los mensajes de error de cada campo que fallo
    const errors = err.errors ? Object.values(err.errors).map(e => e.message) : [err.message];
    return res.status(400).json({
      error: 'Error de validacion',
      details: errors
    });
  }

  // Errores de duplicado (unique constraint de MongoDB)
  // Codigo 11000 = "duplicate key error"
  if (err.code === 11000) {
    // Extraemos que campo esta duplicado (ej: "username", "email")
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({
      error: `Ya existe un registro con ese ${field}`
    });
  }

 // Errores de Zod (validacion de input)
  if (err.name === 'ZodError') {
    const issues = err.errors || err.issues || []
    return res.status(400).json({
      error: 'Datos de entrada invalidos',
      details: issues.map(e => ({
        field: e.path.join('.'),
        message: e.message
      }))
    });
  }

  // CastError de Mongoose (ObjectId inválido, tipo incorrecto en param)
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: 'Identificador con formato inválido'
    });
  }

  // Errores de JWT (token expirado, invalido...)
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Token invalido' });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token expirado' });
  }

  // Cualquier otro error: devolvemos 500 con mensaje generico
  // NUNCA el mensaje real del error (podria revelar info interna)
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: statusCode === 500
      ? 'Error interno del servidor'  // Mensaje generico para el cliente
      : err.message                    // Para errores 4xx si enviamos el mensaje
  });
}

module.exports = errorHandler;