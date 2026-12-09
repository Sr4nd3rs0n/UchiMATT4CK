// Importamos mongoose
const mongoose = require('mongoose');

// Esquema de Engagement (ejercicio de Purple Team)
// Es el equivalente al "Audit" de pwndoc-ng
// Un engagement agrupa todos los findings de un ejercicio concreto
// Ejemplo: "PT-2026-042 — Simulacion de Ransomware en Acme Corp"
const engagementSchema = new mongoose.Schema({

  // Nombre identificativo del engagement
  // Recomendamos usar un formato consistente: PT-YYYY-NNN — Descripcion
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },

  // Datos del cliente para el que se realiza el ejercicio
  // Se embeben directamente (no es una coleccion aparte)
  // porque cada engagement puede tener datos de cliente ligeramente distintos
  client: {
    name: {
      type: String,
      required: true,
      trim: true
    },
    // Logo del cliente (ruta al archivo subido)
    // Se usa en la portada del informe DOCX generado
    logo: {
      type: String,
      default: null
    },
    // Informacion de contacto del cliente
    contactName: {
      type: String,
      trim: true,
      default: ''
    },
    contactEmail: {
      type: String,
      trim: true,
      default: ''
    }
  },

  // Alcance del ejercicio
  // Describe que sistemas, redes o aplicaciones se van a probar
  // Ej: "Active Directory + endpoints Windows 11 + segmento DMZ"
  scope: {
    type: String,
    required: true,
    maxlength: 5000
  },

  // Fechas de inicio y fin del ejercicio
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },

  // Estado del engagement
  // - draft: creado pero no iniciado
  // - in_progress: ejercicio en curso, se estan agregando findings
  // - completed: ejercicio terminado, pendiente de informe
  // - reported: informe generado y entregado
  status: {
    type: String,
    enum: ['draft', 'in_progress', 'completed', 'reported'],
    default: 'draft'
  },

  // Equipo asignado al engagement
  // Cada miembro tiene un userId (referencia al modelo User) y un rol
  // Un mismo usuario podria participar en varios engagements
  // El rol aqui puede diferir del rol global del usuario:
  //   un usuario con rol global "lead" podria actuar como "red" en un engagement concreto
  team: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',       // Referencia al modelo User para poder hacer populate()
      required: true
    },
    role: {
      type: String,
      enum: ['red', 'blue', 'lead', 'admin'],
      required: true
    }
  }],

  // Secciones personalizadas del informe
  // Permite agregar secciones extra que no estan en la plantilla por defecto
  // Ej: "Contexto de amenazas", "Limitaciones del ejercicio"
  customSections: [{
    title: {
      type: String,
      required: true,
      trim: true
    },
    // Contenido en HTML sanitizado (editado con Tiptap en el frontend)
    content: {
      type: String,
      default: ''
    },
    // Orden de aparicion en el informe (0, 1, 2...)
    order: {
      type: Number,
      default: 0
    }
  }],

  // Referencia a la plantilla DOCX que se usara para generar el informe
  templateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Template',  // Lo crearemos despues
    default: null
  },

  // Array de referencias a los findings de este engagement
  // Usamos referencias (ObjectId) en vez de embeber los findings
  // porque los findings son documentos grandes y complejos
  // y asi podemos buscarlos, paginarlos y editarlos de forma independiente
  findings: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Finding'  // Lo crearemos en el siguiente paso
  }],

  // Notas internas del ejercicio (no aparecen en el informe)
  // Para comunicacion interna del equipo
  notes: {
    type: String,
    default: '',
    maxlength: 10000
  },

  // Sesiones de ejecucion por pestaña (Initial Execution, Retest 1, etc.)
  // Mapa: tabKey -> array de sesiones
  // Ej: { killchain: [{ key: 'initial', label: 'Initial Execution', order: 0 }] }
  tabSessions: {
    type: Map,
    of: [{
      key: { type: String, required: true, trim: true, maxlength: 50 },
      label: { type: String, required: true, trim: true, maxlength: 100 },
      order: { type: Number, default: 0 }
    }],
    default: {}
  },

  // Tipo de Engagement
  engagementType: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'EngagementType',
    default: null
  },

  // Quien creo el engagement
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }

}, {
  timestamps: true  // createdAt y updatedAt automaticos
});

// ============================================================
// VALIDACION: la fecha de fin debe ser posterior a la de inicio
// ============================================================
// Se ejecuta antes de guardar y lanza un error si las fechas no cuadran
engagementSchema.pre('validate', function () {
  if (this.startDate && this.endDate && this.endDate <= this.startDate) {
    this.invalidate('endDate', 'La fecha de fin debe ser posterior a la de inicio');
  }
});

// ============================================================
// METODO: comprobar si un usuario pertenece al equipo
// ============================================================
// Recibe un userId y devuelve true si esta en el array team
// Se usa en el middleware RBAC para autorizar acciones sobre el engagement
engagementSchema.methods.isTeamMember = function (userId) {
  return this.team.some(
    member => member.userId.toString() === userId.toString()
  );
};

// ============================================================
// METODO: obtener el rol de un usuario en este engagement
// ============================================================
// Devuelve 'red', 'blue' o 'lead', o null si no esta en el equipo
engagementSchema.methods.getMemberRole = function (userId) {
  const member = this.team.find(
    m => m.userId.toString() === userId.toString()
  );
  return member ? member.role : null;
};

// ============================================================
// METODO VIRTUAL: metricas de deteccion
// ============================================================
// Los virtuals son campos calculados que no se guardan en MongoDB
// Se calculan al vuelo cuando los pides
// Para que funcionen en JSON hay que activar { virtuals: true } en toJSON
engagementSchema.virtual('findingsCount').get(function () {
  return this.findings ? this.findings.length : 0;
});

// Configuramos toJSON para incluir los virtuals en las respuestas API
engagementSchema.set('toJSON', { virtuals: true });
engagementSchema.set('toObject', { virtuals: true });

// Indices para las consultas mas frecuentes
engagementSchema.index({ status: 1 });                  // Filtrar por estado
engagementSchema.index({ 'team.userId': 1 });           // "Mis engagements"
engagementSchema.index({ createdBy: 1 });               // "Engagements que cree"
engagementSchema.index({ engagementType: 1 });          // Indice de EngagementType
engagementSchema.index({ startDate: -1, endDate: -1 }); // Ordenar por fecha (mas recientes primero)

// Exportamos — crea la coleccion "engagements" en MongoDB
module.exports = mongoose.model('Engagement', engagementSchema);