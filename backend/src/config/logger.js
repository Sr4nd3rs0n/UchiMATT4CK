// Configuracion de Winston (logger estructurado)
// Winston permite escribir logs con distintos niveles (info, warn, error)
// y enviarlos a distintos destinos (consola, archivo, SIEM...)
const winston = require('winston');

// Formato personalizado para los logs
// Cada linea incluye: timestamp + nivel + mensaje + datos extra
const logFormat = winston.format.combine(
  // Anyade timestamp ISO a cada log
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),

  // Captura errores con su stack trace completo
  winston.format.errors({ stack: true }),

  // Permite interpolar variables: logger.info('Usuario %s creado', username)
  winston.format.splat(),

  // Formato final del log como JSON estructurado
  // JSON es mas facil de parsear por herramientas como ELK, Splunk, etc.
  winston.format.json()
);

// Formato para la consola en desarrollo (mas legible que JSON puro)
const consoleFormat = winston.format.combine(
  winston.format.colorize(),  // Colores por nivel (rojo=error, amarillo=warn...)
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    // Si hay datos extra (meta), los mostramos como JSON
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${timestamp} [${level}]: ${message}${metaStr}`;
  })
);

// Creamos el logger con sus destinos (transports)
const logger = winston.createLogger({
  // Nivel minimo de log segun el entorno
  // En produccion solo info y superiores (no debug)
  // En desarrollo todo
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',

  // Formato por defecto (JSON estructurado)
  format: logFormat,

  // Metadatos que se anyaden a TODOS los logs automaticamente
  defaultMeta: { service: 'uchimattack' },

  // Destinos de los logs
  transports: [
    // En produccion: logs de error a un archivo separado
    // Facilita encontrar errores sin buscar entre miles de logs info
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',           // Solo errores
      maxsize: 5242880,         // 5 MB maximo por archivo
      maxFiles: 5               // Rotar: mantener ultimos 5 archivos
    }),

    // Todos los logs (info + warn + error) a otro archivo
    new winston.transports.File({
      filename: 'logs/combined.log',
      maxsize: 5242880,
      maxFiles: 10
    })
  ]
});

// En desarrollo: tambien mostrar logs en la consola con formato legible
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: consoleFormat
  }));
}

module.exports = logger;