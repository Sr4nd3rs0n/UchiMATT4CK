// Validaciones para gestión de usuarios (panel admin)
const { z } = require('zod');

// Crear usuario (desde panel admin)
const createUserSchema = z.object({
  username: z
    .string()
    .min(3, 'El username debe tener al menos 3 caracteres')
    .max(50, 'El username no puede superar 50 caracteres')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'El username solo puede contener letras, números, puntos, guiones y guiones bajos'),

  email: z
    .string()
    .email('Email no válido')
    .max(200),

  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(128),

  role: z
    .enum(['red', 'blue', 'lead', 'admin'])
    .default('red')
});

// Actualizar usuario (campos parciales)
const updateUserSchema = z.object({
  email: z.string().email('Email no válido').max(200).optional(),
  role: z.enum(['red', 'blue', 'lead', 'admin']).optional(),
  active: z.boolean().optional()
});

// Reset de contraseña por admin
const resetPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(128)
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  resetPasswordSchema
};
