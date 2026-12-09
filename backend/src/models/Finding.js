// Importamos mongoose
const mongoose = require('mongoose');

// ============================================================
// SUB-ESQUEMA: Evidencia (capturas, logs, videos)
// ============================================================
// Lo definimos aparte porque se reutiliza tanto en redTeam como en blueTeam
// Cada evidencia es un archivo subido con su descripcion
const evidenceSchema = new mongoose.Schema({

  // Tipo de evidencia
  // - screenshot: captura de pantalla
  // - log: fragmento de log o salida de comando
  // - pcap: captura de red
  // - video: grabacion de pantalla
  // - other: cualquier otro tipo
  type: {
    type: String,
    enum: ['screenshot', 'log', 'pcap', 'video', 'other'],
    required: true
  },

  // Ruta al archivo en el servidor (dentro de /uploads)
  // El nombre del archivo es un UUID, no el nombre original
  // Esto previene ataques de path traversal
  path: {
    type: String,
    required: true
  },

  // Pie de imagen / descripcion de la evidencia
  // Aparece en el informe debajo de la captura
  caption: {
    type: String,
    trim: true,
    default: '',
    maxlength: 500
  }

}, {
  _id: true  // Cada evidencia tiene su propio _id para poder referenciarla
});

// ============================================================
// ESQUEMA PRINCIPAL: Finding
// ============================================================
// Cada finding documenta UN procedimiento adversario observado
// durante el engagement, mapeado a una tecnica ATT&CK
// Tiene dos caras: lo que hizo el Red Team y lo que vio el Blue Team
const findingSchema = new mongoose.Schema({

  // Referencia al engagement al que pertenece este finding
  engagementId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Engagement',
    required: true
  },

  // Pestaña a la que pertenece este finding dentro del engagement
  tabKey: {
    type: String,
    default: 'killchain',
    trim: true,
    maxlength: 50
  },

  // Sesion de ejecucion a la que pertenece (Initial Execution, Retest 1, etc.)
  session: {
    type: String,
    default: 'initial',
    trim: true,
    maxlength: 50
  },

  // Referencia al finding original del que se hizo carry-over
  // Si es null, es un finding original (creado manualmente)
  // Si tiene valor, es una copia de un finding no bloqueado de la sesion anterior
  carryOverFrom: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Finding',
    default: null
  },

  // Flag para indicar que este finding debe trasladarse al siguiente retest
  // El usuario marca/desmarca desde la tabla de findings
  carryOver: {
    type: Boolean,
    default: false
  },

  // Tecnica ATT&CK asociada a este finding
  // Guardamos attackId y name directamente (desnormalizado)
  // para no tener que hacer populate() en cada consulta del heatmap
  // Si MITRE actualiza el nombre, se actualiza en la proxima sincronizacion
  techniqueRef: {
    attackId: {
      type: String,
      match: /^T\d{4}(\.\d{3})?$/
    },
    name: {
      type: String,
      trim: true
    }
  },

  // Tactica ATT&CK asociada
  // Una tecnica puede pertenecer a varias tacticas, pero cada finding
  // se mapea a UNA tactica concreta (el contexto en el que se uso)
  // Ej: T1078 (Valid Accounts) se uso como Initial Access, no como Persistence
  tacticRef: {
    attackId: {
      type: String,
      match: /^TA\d{4}$/
    },
    name: {
      type: String,
      trim: true
    }
  },

  // Titulo descriptivo del finding
  // Debe ser especifico al procedimiento, no generico
  // Bien: "Ejecucion de payload via PowerShell ofuscado con Invoke-Obfuscation"
  // Mal: "PowerShell malicioso"
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 3,
    maxlength: 500
  },

  // ============================================================
  // PERSPECTIVA RED TEAM: que se hizo y como
  // ============================================================
  redTeam: {
    // Descripcion detallada del procedimiento ejecutado
    // Texto enriquecido (HTML sanitizado desde Tiptap)
    procedure: {
      type: String,
      default: '',
      maxlength: 50000  // Permite procedimientos detallados
    },

    // Herramientas utilizadas
    // Ej: ["Cobalt Strike", "Invoke-Obfuscation", "Mimikatz"]
    tools: [{
      type: String,
      trim: true,
      maxlength: 100
    }],

    // Comandos ejecutados (texto plano o bloque de codigo)
    // Se muestra en el informe como bloque de codigo
    commands: {
      type: String,
      default: '',
      maxlength: 20000
    },

    // Evidencias del Red Team (capturas, logs...)
    evidence: [evidenceSchema],

    // Resultado del procedimiento
    // - success: se logro el objetivo completamente
    // - partial: se logro parcialmente (ej: acceso pero sin persistencia)
    // - blocked: el control de seguridad bloqueo la accion
    outcome: {
      type: String,
      enum: ['success', 'partial', 'blocked'],
      default: 'success'
    }
  },

  // ============================================================
  // PERSPECTIVA BLUE TEAM: que se detecto y como se respondio
  // ============================================================
  blueTeam: {
    // Nivel de detección del Blue Team
    // - none: no se detectó nada
    // - telemetry: hay telemetría pero no generó alerta
    // - alerted: generó una alerta
    // - detected: fue detectado y analizado por el equipo
    // - blocked: fue bloqueado/prevenido por los controles
    detectionStatus: {
      type: String,
      enum: ['none', 'telemetry', 'alerted', 'detected', 'blocked'],
      default: 'none'
    },

    // Metodo de deteccion utilizado
    // Ej: "Alerta EDR CrowdStrike + correlacion Sigma rule proc_creation_win_powershell_encoded"
    detectionMethod: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000
    },

    // Tiempo desde la ejecucion hasta la primera alerta
    // Formato string para flexibilidad: "00:04:32", "< 1 min", "No detectado"
    timeToDetect: {
      type: String,
      default: '',
      trim: true
    },

    // Tiempo desde la primera alerta hasta la accion de respuesta
    timeToRespond: {
      type: String,
      default: '',
      trim: true
    },

    // Se recogieron los logs necesarios para investigar?
    // false indica un gap de visibilidad
    logsCollected: {
      type: String,
      default: false
    },

    // Gaps de deteccion identificados
    // Texto libre donde el Blue Team documenta que fallo o que falta
    // Ej: "No hay correlacion entre el evento PowerShell y el login RDP previo.
    //      Falta regla Sigma para detectar ofuscacion Base64 en argumentos."
    detectionGaps: {
      type: String,
      default: '',
      maxlength: 10000
    },

    // Evidencias del Blue Team (alertas, dashboards, timeline de respuesta)
    evidence: [evidenceSchema]
  },

  // ============================================================
  // CAMPOS COMUNES
  // ============================================================

  // Severidad del finding
  // Evaluada por el Lead considerando ambas perspectivas:
  //   Cuanto danyo puede causar (Red) y cuan dificil es detectarlo (Blue)?
  severity: {
    type: String,
    enum: ['critical', 'high', 'medium', 'low', 'info'],
    required: true
  },

  // Recomendaciones de mejora
  // Texto enriquecido con acciones concretas para cerrar los gaps
  recommendations: {
    type: String,
    default: '',
    maxlength: 20000
  },

  // Estado del finding en el flujo de trabajo
  // - draft: borrador, aun incompleto
  // - in_review: pendiente de revision por el Lead
  // - validated: revisado y aprobado por el Lead
  // - disputed: Red y Blue no se ponen de acuerdo, requiere discusion
  status: {
    type: String,
    enum: ['draft', 'in_review', 'validated', 'disputed'],
    default: 'draft'
  },

  customFields: {
    type: Map,
    of: mongoose.Schema.Types.Mixed,
    default: () => new Map()
  },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }

}, {
  timestamps: true
});

// ============================================================
// INDICES
// ============================================================

// Buscar todos los findings de un engagement (la consulta mas frecuente)
findingSchema.index({ engagementId: 1, tabKey: 1, session: 1 });

// Buscar findings por tecnica (para el heatmap: que findings hay en T1059.001?)
findingSchema.index({ 'techniqueRef.attackId': 1 });

// Buscar findings por tactica (para agrupar en el informe)
findingSchema.index({ 'tacticRef.attackId': 1 });

// Buscar findings por severidad (para filtros y estadisticas)
findingSchema.index({ severity: 1 });

// Buscar findings por estado (para el flujo de trabajo: "que queda por revisar?")
findingSchema.index({ status: 1 });

// Indice compuesto para la consulta mas habitual:
// "Todos los findings de este engagement, agrupados por tactica"
findingSchema.index({ engagementId: 1, 'tacticRef.attackId': 1 });

// Exportamos — crea la coleccion "findings" en MongoDB
module.exports = mongoose.model('Finding', findingSchema);