// Importamos mongoose
const mongoose = require('mongoose');

// Esquema de log de auditoria
// Registra TODAS las acciones importantes que ocurren en la aplicacion
// Es inmutable: los logs no se editan ni se borran (append-only)
// Esto es fundamental para un equipo de seguridad:
//   - Trazabilidad de quien hizo que y cuando
//   - Evidencia en caso de incidente
//   - Cumplimiento normativo
const auditLogSchema = new mongoose.Schema({

  // Accion realizada
  // Usamos un formato consistente: recurso_verbo
  action: {
    type: String,
    required: true,
    enum: [
      // Autenticacion
      'user_login',
      'user_logout',
      'user_create',
      'totp_enable',
      'totp_verify',
      'totp_disable',
      'totp_reset',
      'token_refresh',

      // Usuarios
      'user_update',
      'user_delete',
      'password_change',
      'password_reset',

      // Engagements
      'engagement_create',
      'engagement_update',
      'engagement_delete',
      'engagement_status_change',

      // Findings
      'finding_create',
      'finding_update',
      'finding_delete',
      'finding_status_change',

      // Informes
      'report_generate',
      'report_upload_drive',

      // Plantillas
      'template_upload',
      'template_import_google',
      'template_delete',

      // Datos ATT&CK
      'attack_sync',

      // Google OAuth
      'google_link',
      'google_unlink'
    ]
  },

  // Usuario que realizo la accion
  // Puede ser null para acciones del sistema (ej: sync automatico de ATT&CK)
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  // Nombre de usuario en el momento de la accion
  // Lo guardamos desnormalizado porque si el usuario se elimina,
  // el log debe seguir siendo legible
  username: {
    type: String,
    default: 'system'
  },

  // Direccion IP desde la que se realizo la accion
  // Importante para detectar accesos sospechosos
  ip: {
    type: String,
    default: ''
  },

  // User-Agent del navegador
  // Ayuda a identificar desde que dispositivo se actuo
  userAgent: {
    type: String,
    default: ''
  },

  // ID del recurso afectado (engagement, finding, template, user...)
  // Tipo String para poder guardar cualquier tipo de ID
  resourceId: {
    type: String,
    default: null
  },

  // Tipo de recurso afectado
  resourceType: {
    type: String,
    enum: ['engagement', 'finding', 'template', 'user', 'attack_data', null],
    default: null
  },

  // Detalles adicionales de la accion (formato libre)
  // Ej: { previousStatus: 'draft', newStatus: 'in_review' }
  // Ej: { driveFileId: '1abc...', convertedToGoogleDoc: true }
  // IMPORTANTE: nunca guardar datos sensibles aqui (passwords, tokens)
  details: {
    type: mongoose.Schema.Types.Mixed,  // Acepta cualquier estructura JSON
    default: {}
  },

  // Resultado de la accion
  // - success: todo fue bien
  // - failure: la accion fallo (ej: login incorrecto)
  // - error: error inesperado del sistema
  result: {
    type: String,
    enum: ['success', 'failure', 'error'],
    default: 'success'
  }

}, {
  // timestamps: true anyade createdAt automaticamente
  // Para logs de auditoria, createdAt ES el timestamp del evento
  timestamps: true
});

// ============================================================
// SEGURIDAD: hacer el esquema inmutable (append-only)
// ============================================================
// Bloqueamos las operaciones de actualizacion y eliminacion
// Un log de auditoria nunca debe poder modificarse ni borrarse
// Si alguien intenta hacerlo, lanzamos un error

// Bloquear actualizaciones
auditLogSchema.pre('findOneAndUpdate', function () {
  throw new Error('Los logs de auditoria no se pueden modificar');
});

// Bloquear eliminacion individual
auditLogSchema.pre('findOneAndDelete', function () {
  throw new Error('Los logs de auditoria no se pueden eliminar');
});

// Bloquear eliminacion masiva
auditLogSchema.pre('deleteMany', function () {
  throw new Error('Los logs de auditoria no se pueden eliminar');
});

// ============================================================
// METODO ESTATICO: registrar un evento de forma sencilla
// ============================================================
// En vez de construir el objeto completo cada vez, usamos este helper
// Se llama asi: await AuditLog.logEvent({ action: '...', userId: '...' })
auditLogSchema.statics.logEvent = async function (data) {
  try {
    return await this.create(data);
  } catch (error) {
    // Si el log falla, lo imprimimos por consola pero NO bloqueamos la accion del usuario
    // El logging nunca debe interrumpir la operacion principal
    console.error('Error escribiendo audit log:', error.message);
  }
};

// Indices para consultas frecuentes en el panel de auditoria
auditLogSchema.index({ action: 1 });                  // Filtrar por tipo de accion
auditLogSchema.index({ userId: 1 });                   // "Que hizo este usuario?"
auditLogSchema.index({ createdAt: -1 });               // Ordenar cronologicamente (mas recientes primero)
auditLogSchema.index({ resourceType: 1, resourceId: 1 }); // "Que paso con este engagement?"
auditLogSchema.index({ result: 1 });                   // Filtrar por fallos/errores

// TTL index: auto-eliminar logs despues de 365 dias (opcional)
// Descomenta la siguiente linea si quieres rotacion automatica
// auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

// Exportamos — crea la coleccion "auditlogs" en MongoDB
module.exports = mongoose.model('AuditLog', auditLogSchema);