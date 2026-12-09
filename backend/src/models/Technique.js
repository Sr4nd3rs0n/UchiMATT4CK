// Importamos mongoose
const mongoose = require('mongoose');

// Esquema de una Tecnica de MITRE ATT&CK
// Las Tecnicas representan el "como" de una accion adversaria
// Ejemplo: T1059 (Command and Scripting Interpreter)
// Las sub-tecnicas agregan detalle: T1059.001 (Powershell), T1059.003 (Windows Command Shell)
const techniqueSchema = new mongoose.Schema({

    // ID de ATT&CK (ej: T1059 o T1059.001 para subtecnica)
    // La regex acepta ambos formatos:
    //      T1059 = Tecnica Padre
    //      T1059.001 = Subtecnica
    // Desglose: T + 4 digitos + opcionalmente (.3 digitos)
    attackId: {
        type: String,
        required: true,
        unique: true,
        match: /^T\d{4}(\.\d{3})?$/
    },

    // Nombre legible (ej: "Command and Scripting Interpreter")
    name: {
        type: String,
        required: true,
        trim: true
    },
    
    // ID en formato STIX 2.1
    stixId: {
        type: String,
        default: null
    },

    // Array de tacticas donde aplica esta tecnica
    // Una tecnica puede pertenecer a varias tacticas a la vez
    // EJ: T1059 pertenece a TA0002 (Executions)
    // Guardamos los attackId de las tacticas como referencia
    tacticRefs: [{
        type: String,
        match: /^TA\d{4}$/  // Validamos que cada referencia sea un ID de tactica valido
    }],

    // Referencia a la tecnica padre (solo para subtecnicas)
    // Si es null, es tecnica padre
    // Si tiene valor (ej: T1059), es subtecnica de ese padre
    // Esto nos permite construir el arbol de Tecnica -> Subtecnicas
    parentTechnique: {
        type: String,
        default: null,
        match:  /^T\d{4}$/  // Si existe, debe ser un ID de tecnica padre valido (sin .xxx)
    },

    // Plataformas donde aplica esta tecnica
    // Ej: ["Windows", "Linux", "macOS", "Azure AD"]
    // Util para fultrar en el heatmap segun el scope de engagement
    platforms: [{
        type: String,
        trim: true
    }],

    // Fuentes de datos que permiten detectar esta tecnica
    // Formato ATT&CK v15: "Data Source: Data Component"
    // Ej: ["Process: Process Creation", "Command: Command Execution"]
    // Ayuda al Blue Team a saber que logs necesita
    dataSources: [{
        type: String,
        trim: true
    }],

    // Guia de deteccion proporcionada por MITRE
    // Texto libre que describe como detectar el uso de esta tecnica
    detection: {
        type: String,
        default: ''
    },

    // Descripcion completa de la tecnica
    description: {
        type: String,
        default: ''
    },

    // Mitigaciones aplicables a esa tecnica
    // Cada mitigacion tiene su propio ID de ATT&CK (M1049, M1038, ...)
    // Se importan desde las relaciones de STIX tipo "mitigates"
    mitigations: [{
        mitigationId: {
            type: String,
            match: /^M\d{4}$/  // Formato de ID de mitigacion: M + 4 digitos
        },

        name: {
            type: String,
            trim: true
        },
        
        description: {
            type: String,
            default: ''
        }
    }],

    // Version de ATT&CK de la que se importo
    version: {
        type: String,
        default: ''
    },
    
    // Ultima sincronizacion con MITRE
    lastSync: {
        type: Date,
        default: Date.now
    }

}, {
    timestamps: true
});



// Indice por tacticRefs para buscar todas las Tecnicas de una Tactica
// EJ: "dame todas las tecnicas de TA0002 (Execution)"
// MongoDB indexa Arrays automaticamente (multikey index)
techniqueSchema.index({ tacticRefs: 1 });

// Exportamos el modelo - crea la coleccion "techniques" en MongoDB
module.exports = mongoose.model('Technique', techniqueSchema);
