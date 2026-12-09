// ============================================================
// SERVER.JS — Punto de entrada de la aplicacion
// ============================================================
// Este archivo arranca el servidor: conecta a MongoDB y escucha en el puerto
// Se ejecuta con: node src/server.js (o nodemon en desarrollo)

const app = require('./app');
const config = require('./config');
const connectDB = require('./config/db');
const logger = require('./config/logger');

// Funcion principal async para poder usar await
async function startServer() {
  // 1. Conectamos a MongoDB (si falla, process.exit(1) en connectDB)
  await connectDB();

  // 2. Arrancamos el servidor HTTP
  const server = app.listen(config.port, () => {
    logger.info(`UchiMattack arrancado en puerto ${config.port} [${config.env}]`);
    logger.info(`Health check: http://localhost:${config.port}/api/health`);
  });

  // ============================================================
  // GRACEFUL SHUTDOWN
  // ============================================================
  // Cuando el proceso recibe una senyal de parada (Ctrl+C o Docker stop),
  // cerramos las conexiones limpiamente en vez de cortar de golpe
  // Esto evita dejar conexiones zombi en MongoDB

  // SIGTERM = Docker/Kubernetes pide parar el contenedor
  // SIGINT = el usuario pulsa Ctrl+C en la terminal
  const shutdown = async (signal) => {
    logger.info(`${signal} recibido. Cerrando servidor...`);

    // Dejamos de aceptar nuevas conexiones
    server.close(async () => {
      logger.info('Servidor HTTP cerrado');

      // Cerramos la conexion a MongoDB
      const mongoose = require('mongoose');
      await mongoose.connection.close();
      logger.info('Conexion MongoDB cerrada');

      process.exit(0);
    });

    // Si el cierre tarda mas de 10 segundos, forzamos la salida
    setTimeout(() => {
      logger.error('Cierre forzado por timeout');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Capturamos errores no controlados para que no tumben el proceso silenciosamente
  process.on('unhandledRejection', (reason) => {
    logger.error('Promesa rechazada sin manejar:', reason);
  });

  process.on('uncaughtException', (error) => {
    logger.error('Excepcion no capturada:', error);
    // En caso de excepcion no capturada, lo mejor es reiniciar
    // porque el estado de la app puede ser inconsistente
    process.exit(1);
  });
}

// Arrancamos
startServer();