// Importamos mongoose para definir el esquema y modelo de MongoDB
const mongoose = require('mongoose')

// Definimos el esquema de una Tactica de MITTRE ATT&CK
// Las Tacticas representan el "por que" de una accion adversaria
// Ejemplo: Initial Access (TA0001), Execution (TA0002), Persistence (TA0003)...
const tacticSchema = new mongoose.Schema({

    // ID de ATT&CT (ej: TA0001)
    // La regex /^TA\d{4}$/ asegura que solo se acepten IDs validos:
    //      ^ = empieza por
    //      TA = literal "TA"
    //      \d{4} = exactamente 4 digitos
    //      $ = termina ahi (nada mas despues)
    attackId: {
        type: String,
        required: true,
        trim: true  // Elimina espacios en blanco al inicio y al final
    },

    // Nombre legible de la tactica (ej: "Initial Access")
    name: {
        type: String,
        required: true,
        trim: true
    },

    // ID en formato STIX 2.1 (ej: "x-mittre-tactic--abcdef-1234...")
    // Es el identificador unico que usa MITRE internamente en sus bundles STIX
    // Lo necesitamos para sincronizar datos sin crear duplicados
    stixId: {
        type: String,
        required: true,
        unique: true
    },

    // Nombre corto en formato slug (ej: "initial-access")
    // MITRE lo usa para construir URLs y relaciones internas
    shortName: {
        type: String,
        required: true,
        trim: true
    },

    // Descripcion completa de la tactica
    description: {
        type: String,
        default: ''
    },

    // A que matriz pertenece: enterprise-attack, mobile-attack, ics-attack
    // Por defecto usamos Enterprise que es la mas comun para Purple Team
    matrix: {
        type: String,
        default: 'enterprise-attack'
    },

    // Version de ATT&CK de la que se importo (ej: 15.0)
    // Util para saber si los datos estan actualizados
    version: {
        type: String,
        default: ''
    },

    // Fecha de la ultima sincronizacion con los datos de MITRE
    lastSync: {
        type: Date,
        default: Date.now
    }

}, {
    // timestamps: true hace que Mongoose agregue automaticamente:
    //      createdAT - fecha de creacion del documento
    //      updatedAT - fecha de la ultima modificacion
    // No tenemos que gestionarlos manualmente
    timestamps: true
});

// Creamos un indice en attackId para que las busquedas por este campo
// sea rapidas (ej: buscar la tactica TA0001)
// MongoDB ya crea un indice por el "unique: true", pero lo dejamos 
// explicito para documentar la intencion
tacticSchema.index({ attackId: 1 });

// Exportamos el modelo par ausarlo en controladores y servicios
// mongoose.model('Tactic', ...) crea la coleccion "tactics" en MongoDB
module.exports = mongoose.model('Tactic', tacticSchema);