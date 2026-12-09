// Importamos las dependencias necesarias
const mongoose = require('mongoose');
const argon2 = require('argon2');

// Esquema de usuario del sistema
// Soporta cuatro roles: red, blue, lead, admin
// Incluye segundo factor de autenticacion (TOTP) y proteccion anti-brute-force
const userSchema = new mongoose.Schema({

    // Nombre de usuario unico para login
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 3,
        maxlength: 50
    },

    // Email del usuario (unico, para notificaciones y recuperacio)
    email: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,  // Normaliza a minusculas para evitar duplicados (User@x.com = user@x.com)
    },

    // Hash de la pass (nunca guardamos la pass en texto plano)
    // Se genera automaticamente con el middleware pre-save de mas abajo
    passwordHash: {
        type: String,
        required: true,
        select: false
    },

    // Rol del usuario en el equipo
    // - red: operador Red Team, solo edita campos redTeam de findings
    // - blue: operador Blue Team, solo edita campos blueTeam de findings
    // - lead: lider del equipo, puede crear engagements y generar informes
    // - admin: control total, incluyendo sync ATT&CK y gestion de usuarios
    role: {
        type: String,
        required: true,
        enum: ['red', 'blue', 'lead', 'admin'], // Solo acepta estos cuatro valores
        default: 'red'
    },

    // Secreto TOTP cifrado para segundo factor de autenticacion
    // Se almacena cifrado con AES-256-GCM (la clave viene de ENCRYPTION_MASTER_KEY)
    // null = el usuario aun no ha configurado 2FA
    totpSecret: {
        type: String,
        default: null,
        select: false
    },

    // Indica si el usuario ya activo el segundo factor
    // Se pone a true cuando verifica su primer codigo TOTP correctamente
    totpEnabled: {
        type: Boolean,
        default: false
    },

    // Fecha del ultimo login exitoso
    // Util para auditoria y para detectar cuentas inactivas
    lastLogin: {
        type: Date,
        default: null
    },

    // Contador de intentos de login fallidos consecutivos
    // Se resetea a 0 tras un login exitoso
    failedAttempts: {
        type: Number,
        default: 0
    },

    // Fecha hasta la que la cuenta esta bloqueada
    // Si es null o esta en el pasado, la cuenta esta activa
    // Se activa tras 5 intentos fallidos (30 minutos de bloqueo)
    lockedUntil: {
        type: Date,
        default: null
    },

    // Token de refresco cifrado (para invalidar sesiones)
    // Se almacena hasheado, no en texto plano
    // null = no hay sesion activa
    refreshToken: {
        type: String,
        default: null,
        select: false
    },

    // Fecha del ultimo cambio de contraseña
    // Se usa para invalidar tokens emitidos antes del cambio
    passwordChangedAt: {
        type: Date,
        default: null
    },

    // Indica si la cuenta está activa
    // Un admin puede desactivar usuarios sin borrarlos
    // Un usuario desactivado no puede hacer login
    active: {
        type: Boolean,
        default: true
    },

    // Tokens de OAuth de Google (difrados con AES-256-GCM)
    // Se rellenan cuando el usuario vincula su cuenta con Google
    google: {
        accessToken: {type: String, default: null},
        refreshToken: {type: String, default: null},
        tokenExpiry: {type: Date, default: null}
    }
}, {
    timestamps: true
});

// ============================================================
// MIDDLEWARE PRE-SAVE: hashear pass automaticamente
// ============================================================
// Se ejecuta ANTES de guardar el documento en MongoDB
// Solo hashea si la pass fue modificada (no en cada save)
// Usa Argon2id, que es el algoritmo recomendado actualmente
// (mas resistente que bcrypt a ataques por GPU)
userSchema.pre('save', async function () {
    if (!this.isModified('passwordHash')) return;

    this.passwordHash = await argon2.hash(this.passwordHash, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4
    });
});

// ============================================================
// METODO: verificar password
// ============================================================
// Compara una password en texto plano contra el hash almacenado
// Devuelve true si coincide, false si no
// Se usa en el controlador de login
userSchema.methods.verifyPassword = async function (plainPassword) {
    return argon2.verify(this.passwordHash, plainPassword);
};

// ============================================================
// METODO: comprobar si la cuenta esta bloqueada
// ============================================================
// Devuelve true si lockedUntil existe y aun no ha pasado
userSchema.methods.isLocked = function () {
    return this.lockedUntil && this.lockedUntil > new Date();
};

// ============================================================
// METODO: registrar intento fallido de login
// ============================================================
// Incrementa el contador y bloquea la cuenta tras 5 intentos
// El bloqueo dura 30 minutos (1800000 ms)
userSchema.methods.registerFailedAttempt = async function () {
    const update = { $inc: { failedAttempts: 1 } };
    const newCount = this.failedAttempts + 1;
    if (newCount >= 5) {
        update.$set = { lockedUntil: new Date(Date.now() + 30 * 60 * 1000) };
    }
    await this.constructor.updateOne({ _id: this._id }, update);
    this.failedAttempts = newCount;
    if (update.$set) this.lockedUntil = update.$set.lockedUntil;
};

// ============================================================
// METODO: registrar login exitoso
// ============================================================
// Resetea el contador de intentos fallidos y actualiza lastLogin
userSchema.methods.registerSuccessfulLogin = async function () {
  const now = new Date();
  await this.constructor.updateOne({ _id: this._id }, {
    $set: { failedAttempts: 0, lockedUntil: null, lastLogin: now }
  });
  this.failedAttempts = 0;
  this.lockedUntil = null;
  this.lastLogin = now;
};

// ============================================================
// SEGURIDAD: nunca devolver campos sensibles en las respuestas
// ============================================================
// Cuando convertimos el documento a JSON (ej: al enviarlo en una API response),
// eliminamos automaticamente los campos sensibles
// Asi evitamos fugas accidentales de datos
userSchema.methods.toJSON = function () {
  const user = this.toObject();
  delete user.passwordHash;
  delete user.totpSecret;
  delete user.refreshToken;
  delete user.google;
  delete user.__v;
  return user;
};

// Exportamos el modelo — crea la coleccion "users" en MongoDB
module.exports = mongoose.model('User', userSchema);