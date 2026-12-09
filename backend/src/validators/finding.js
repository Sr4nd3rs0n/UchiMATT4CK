// Validaciones para findings (hallazgos de Purple Team)
const { z } = require('zod');

// Evidencia (screenshot, log, pcap, etc.)
const evidenceSchema = z.object({
  type: z.enum(['screenshot', 'log', 'pcap', 'video', 'other']),
  path: z.string().min(1, 'Path de evidencia requerido'),
  caption: z.string().max(500).optional().default('')
});

// Crear finding
const createFindingSchema = z.object({
  // Referencia a la tecnica ATT&CK (desnormalizada)
  techniqueRef: z.object({
    attackId: z.string().regex(/^T\d{4}(\.\d{3})?$/, 'attackId de tecnica no valido'),
    name: z.string().min(1, 'Nombre de tecnica requerido')
  }).optional(),

  // Referencia a la tactica
  tacticRef: z.object({
    attackId: z.string().regex(/^TA\d{4}$/, 'attackId de tactica no valido'),
    name: z.string().min(1, 'Nombre de tactica requerido')
  }).optional(),

  title: z
    .string()
    .min(3, 'El titulo debe tener al menos 3 caracteres')
    .max(300, 'El titulo no puede superar 300 caracteres'),

  // Datos del Red Team
  redTeam: z.object({
    procedure: z.string().max(10000).optional().default(''),
    tools: z.array(z.string().max(200)).optional().default([]),
    commands: z.string().max(10000).optional().default(''),
    evidence: z.array(evidenceSchema).optional().default([]),
    outcome: z.enum(['success', 'partial', 'blocked']).optional()
  }).optional(),

  // Datos del Blue Team
  blueTeam: z.object({
    detectionStatus: z.enum(['none', 'telemetry', 'alerted', 'detected', 'blocked']).optional().default('none'),
    detectionMethod: z.string().max(5000).optional().default(''),
    timeToDetect: z.string().max(100).optional().default(''),
    timeToRespond: z.string().max(100).optional().default(''),
    logsCollected: z.string().max(5000).optional().default(''),
    detectionGaps: z.string().max(5000).optional().default(''),
    evidence: z.array(evidenceSchema).optional().default([])
  }).optional(),

  tabKey: z
    .string()
    .max(50)
    .default('killchain')
    .optional(),

  session: z
    .string()
    .max(50)
    .default('initial')
    .optional(),

  severity: z
    .enum(['critical', 'high', 'medium', 'low', 'info'])
    .optional()
    .default('medium'),

  recommendations: z
    .string()
    .max(10000)
    .optional()
    .default(''),

  status: z
    .enum(['draft', 'in_review', 'validated', 'disputed'])
    .optional()
    .default('draft'),

  carryOver: z
    .boolean()
    .optional()
    .default(false),

  customFields: z
    .record(z.string(), z.any())
    .optional()
    .default({})
});

// Actualizar finding (campos parciales)
// Usamos .partial() pero redefinimos campos con .default() para que
// no sobreescriban tabKey, session, severity ni status cuando no se envían
const updateFindingSchema = createFindingSchema
  .partial()
  .omit({ tabKey: true, session: true })
  .extend({
    tabKey: z.string().max(50).optional(),
    session: z.string().max(50).optional(),
    severity: z.enum(['critical', 'high', 'medium', 'low', 'info']).optional(),
    status: z.enum(['draft', 'in_review', 'validated', 'disputed']).optional(),
    carryOver: z.boolean().optional(),
    customFields: z.record(z.string(), z.any()).optional()
  });

module.exports = {
  createFindingSchema,
  updateFindingSchema
};