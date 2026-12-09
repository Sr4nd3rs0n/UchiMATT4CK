// Validaciones para engagements (ejercicios de Purple Team)
const { z } = require('zod');

// Crear engagement
const createEngagementSchema = z.object({
  name: z
    .string()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(200, 'El nombre no puede superar 200 caracteres'),

  client: z.object({
    name: z.string().min(1, 'Nombre de cliente requerido').max(200),
    logo: z.string().max(500).optional(),
    contactName: z.string().max(100).optional(),
    contactEmail: z.string().email('Email de contacto no valido').optional()
  }),

  scope: z
    .string()
    .max(5000, 'El scope no puede superar 5000 caracteres')
    .optional()
    .default(''),

  startDate: z.string().datetime({ message: 'Fecha de inicio no valida (ISO 8601)' }),
  endDate: z.string().datetime({ message: 'Fecha de fin no valida (ISO 8601)' }),

  team: z.array(z.object({
    userId: z.string().min(1, 'userId requerido'),
    role: z.enum(['red', 'blue', 'lead', 'admin'])
  })).optional().default([]),

  templateId: z.string().optional(),
  engagementType: z.string().optional(),

  notes: z
    .string()
    .max(10000)
    .optional()
    .default('')
});

// Actualizar engagement (todos los campos opcionales, sin defaults)
const updateEngagementSchema = z.object({
  name: z
    .string()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(200, 'El nombre no puede superar 200 caracteres'),

  client: z.object({
    name: z.string().min(1, 'Nombre de cliente requerido').max(200),
    logo: z.string().max(500).optional(),
    contactName: z.string().max(100).optional(),
    contactEmail: z.string().email('Email de contacto no valido').optional()
  }),

  scope: z.string().max(5000, 'El scope no puede superar 5000 caracteres'),
  startDate: z.string().datetime({ message: 'Fecha de inicio no valida (ISO 8601)' }),
  endDate: z.string().datetime({ message: 'Fecha de fin no valida (ISO 8601)' }),

  team: z.array(z.object({
    userId: z.string().min(1, 'userId requerido'),
    role: z.enum(['red', 'blue', 'lead', 'admin'])
  })),

  templateId: z.string(),
  engagementType: z.string(),
  notes: z.string().max(10000),

  status: z.enum(['draft', 'in_progress', 'completed', 'cancelled'])
}).partial();

module.exports = {
  createEngagementSchema,
  updateEngagementSchema
};