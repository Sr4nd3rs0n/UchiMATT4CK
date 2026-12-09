// Esquemas de validacion para endpoints de autenticacion
// Usamos Zod para validar y tipar los datos de entrada
// Zod es mas moderno y mas ligero que Joi, y da mensajes de error claros
const { z } = require('zod');

// ============================================================
// REGISTRO: validacion de datos para crear un nuevo usuario
// ============================================================
const registerSchema = z.object({
  // Username: 3-50 caracteres alfanumericos y guiones bajos
  // El regex previene inyeccion de caracteres especiales
  username: z
    .string()
    .min(3, 'El username debe tener al menos 3 caracteres')
    .max(50, 'El username no puede superar 50 caracteres')
    .regex(/^[a-zA-Z0-9_]+$/, 'Solo letras, numeros y guion bajo'),

  // Email: validacion basica de formato
  email: z
    .string()
    .email('Email no valido')
    .max(255, 'Email demasiado largo'),

  // Password: minimo 12 caracteres con complejidad
  // Exigimos mayuscula, minuscula, numero y caracter especial
  // 12 chars es el minimo recomendado por NIST SP 800-63B
  password: z
    .string()
    .min(12, 'La password debe tener al menos 12 caracteres')
    .max(128, 'La password no puede superar 128 caracteres')
    .regex(/[A-Z]/, 'Debe contener al menos una mayuscula')
    .regex(/[a-z]/, 'Debe contener al menos una minuscula')
    .regex(/[0-9]/, 'Debe contener al menos un numero')
    .regex(/[^A-Za-z0-9]/, 'Debe contener al menos un caracter especial'),

  // Rol: opcional en registro, por defecto 'red'
  // Solo un admin puede crear usuarios con rol admin (se valida en el controlador)
  role: z
    .enum(['red', 'blue', 'lead', 'admin'])
    .optional()
    .default('red')
});

// ============================================================
// LOGIN: validacion de credenciales
// ============================================================
const loginSchema = z.object({
  // Aceptamos login por username o email
  username: z.string().min(1, 'Username requerido'),
  password: z.string().min(1, 'Password requerida'),

  // Codigo TOTP opcional (6 digitos)
  // Solo se requiere si el usuario tiene 2FA activado
  totpCode: z
    .string()
    .length(6, 'El codigo TOTP debe tener 6 digitos')
    .regex(/^\d{6}$/, 'Solo digitos')
    .optional()
});

// ============================================================
// REFRESH TOKEN: validacion para renovar el access token
// ============================================================
const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token requerido').optional()
});

// ============================================================
// TOTP VERIFY: validacion del codigo al activar 2FA
// ============================================================
const totpVerifySchema = z.object({
  token: z
    .string()
    .length(6, 'El codigo debe tener 6 digitos')
    .regex(/^\d{6}$/, 'Solo digitos')
});

// ============================================================
// CAMBIO DE CONTRASEÑA: validacion para cambiar la propia password
// ============================================================
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Contraseña actual requerida'),
  newPassword: z
    .string()
    .min(12, 'La nueva password debe tener al menos 12 caracteres')
    .max(128, 'La password no puede superar 128 caracteres')
    .regex(/[A-Z]/, 'Debe contener al menos una mayuscula')
    .regex(/[a-z]/, 'Debe contener al menos una minuscula')
    .regex(/[0-9]/, 'Debe contener al menos un numero')
    .regex(/[^A-Za-z0-9]/, 'Debe contener al menos un caracter especial')
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  totpVerifySchema,
  changePasswordSchema
};