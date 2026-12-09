// Configuracion de conexion a MongoDB
const mongoose = require('mongoose');

// connectDB() establece la conexion con MongoDB
// Se llama una vez al arrancar la aplicacion
// Si la conexion falla, el proceso se detiene (no tiene sentido una app sin BD)
async function connectDB() {
  try {
    // mongoose.connect() devuelve una promesa
    // MONGO_URI viene del archivo .env (ej: mongodb://localhost:27017/uchimattack)
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // Estas opciones mejoran el comportamiento de la conexion:
      // Tiempo maximo (ms) para establecer la conexion inicial
      serverSelectionTimeoutMS: 5000,

      // Tiempo maximo (ms) para que una operacion se complete
      socketTimeoutMS: 45000
    });

    console.log(`MongoDB conectado: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name}`);

    // Eventos de conexion para monitorizar el estado
    mongoose.connection.on('error', (err) => {
      console.error('Error de conexion MongoDB:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB desconectado. Intentando reconexion...');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('MongoDB reconectado');
    });

  } catch (error) {
    console.error('Error fatal conectando a MongoDB:', error.message);
    // Salimos con codigo 1 (error) porque sin BD la app no puede funcionar
    process.exit(1);
  }
}

module.exports = connectDB;