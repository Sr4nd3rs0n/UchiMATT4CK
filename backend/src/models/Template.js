// Importamos mongoose
const mongoose = require('mongoose');

// Esquema de plantilla DOCX para generacion de informes
// Las plantillas son archivos DOCX con tags de docxtemplater
// que se rellenan con los datos del engagement y sus findings
// Pueden ser subidas directamente o importadas desde Google Docs
const templateSchema = new mongoose.Schema({

  // Nombre descriptivo de la plantilla
  // Ej: "Informe Purple Team - Estandar", "Informe Ejecutivo - Resumido"
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },

  // Descripcion de para que sirve esta plantilla
  // Ej: "Plantilla completa con todos los findings agrupados por tactica"
  description: {
    type: String,
    default: '',
    maxlength: 1000
  },

  // Origen de la plantilla
  // - upload: subida directamente como archivo DOCX
  // - google_doc: importada desde un Google Doc
  sourceType: {
    type: String,
    enum: ['upload', 'google_doc'],
    default: 'upload'
  },

  // Si fue importada desde Google Docs, guardamos el ID del documento
  // para poder re-importar si el usuario actualiza la plantilla en Google
  // Validamos el formato de ID de Google Drive (letras, numeros, guiones, guiones bajos)
  googleDocId: {
    type: String,
    default: null,
    match: /^[a-zA-Z0-9_-]+$/  // Previene inyeccion en URLs de la API de Google
  },

  // El archivo DOCX almacenado como Buffer binario en MongoDB
  // Para plantillas pequenyas (< 5 MB) esto es eficiente
  // Para plantillas mas grandes se podria usar GridFS, pero no es habitual
  file: {
    type: Buffer,
    required: true
  },

  // Tags de docxtemplater detectados en la plantilla
  // Se extraen al importar/subir para validar que son tags reconocidos
  // Ej: ["{engagementName}", "{#tactics}", "{techniqueId}", ...]
  // Util para mostrar al usuario que variables usa la plantilla
  detectedTags: [{
    type: String,
    trim: true
  }],

  // Idioma de la plantilla
  // Permite tener la misma plantilla en varios idiomas
  language: {
    type: String,
    default: 'es',
    enum: ['es', 'en', 'fr', 'pt', 'de']
  },

  // Es la plantilla por defecto?
  // Solo una plantilla puede ser la default a la vez
  // Se usa cuando se crea un engagement sin especificar plantilla
  isDefault: {
    type: Boolean,
    default: false
  },

  // ============================================================
  // Configuracion de imagenes para generacion de informes
  // ============================================================

  // Color del borde de las capturas de pantalla en el DOCX
  // Formato: color hex de 6 caracteres sin # (ej: '000000' para negro)
  // null = sin borde (por defecto)
  // Estilo PwnDoc-ng: se aplica a todas las imagenes de los findings
  imageBorder: {
    type: String,
    default: null,
    validate: {
      validator: function (v) {
        return v === null || /^[a-fA-F0-9]{6}$/.test(v);
      },
      message: 'imageBorder debe ser un color hex de 6 caracteres (ej: 000000)'
    }
  },

  // Ancho por defecto de las imagenes cuando no tienen data-width
  // small: 50%, medium: 75%, large: 100% del area de texto
  imageDefaultWidth: {
    type: String,
    default: 'large',
    enum: ['small', 'medium', 'large']
  },

  // Quiwn subio/importo la plantilla
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }

}, {
  timestamps: true
});

// ============================================================
// MIDDLEWARE: asegurar que solo haya una plantilla por defecto
// ============================================================
// Si esta plantilla se marca como default, quitamos el default a las demas
// Esto se ejecuta antes de guardar
templateSchema.pre('save', async function (next) {
  if (this.isDefault && this.isModified('isDefault')) {
    // Quitamos isDefault a todas las demás plantillas
    await mongoose.model('Template').updateMany(
      { _id: { $ne: this._id }, isDefault: true },
      { isDefault: false }
    );
  }
});

// ============================================================
// SEGURIDAD: no devolver el buffer del archivo en listados
// ============================================================
// El campo file puede pesar varios MB
// Solo lo devolvemos cuando se pide explicitamente (descarga)
// En listados y busquedas lo excluimos para no saturar la red
templateSchema.methods.toJSON = function () {
  const template = this.toObject();
  delete template.file;  // No enviamos el binario en respuestas JSON
  delete template.__v;
  return template;
};

// Indices
templateSchema.index({ sourceType: 1 });
templateSchema.index({ isDefault: 1 });

// Exportamos — crea la coleccion "templates" en MongoDB
module.exports = mongoose.model('Template', templateSchema);