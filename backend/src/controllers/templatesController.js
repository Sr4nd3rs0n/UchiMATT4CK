// Controlador de plantillas DOCX
// Permite subir, listar y gestionar plantillas para informes
const { Template, AuditLog } = require('../models');
const logger = require('../config/logger');
const { generateReport } = require('../services/reportGenerator');

// ============================================================
// GET /api/templates — Listar plantillas
// ============================================================
async function list(req, res, next) {
  try {
    const templates = await Template.find()
      .populate('createdBy', 'username')
      .sort({ isDefault: -1, updatedAt: -1 })
      .lean();

    res.json({
      count: templates.length,
      templates
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/templates/upload — Subir plantilla DOCX
// ============================================================
// Recibe el archivo como base64 en el body (simplificado)
// En produccion usariamos multer para upload de archivos
async function upload(req, res, next) {
  try {
    const { name, description, file, language, isDefault, imageBorder, imageDefaultWidth } = req.body;

    if (!name || !file) {
      return res.status(400).json({
        error: 'Se requiere nombre y archivo (base64)'
      });
    }

    // Decodificar el base64 a Buffer
    const fileBuffer = Buffer.from(file, 'base64');

    const template = new Template({
      name,
      description: description || '',
      sourceType: 'upload',
      file: fileBuffer,
      language: language || 'es',
      isDefault: isDefault || false,
      imageBorder: imageBorder || null,
      imageDefaultWidth: imageDefaultWidth || 'large',
      createdBy: req.user._id
    });

    await template.save();

    await AuditLog.logEvent({
      action: 'template_upload',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: template._id,
      resourceType: 'Template',
      details: { name: template.name },
      result: 'success'
    });

    logger.info(`Plantilla subida: ${template.name}`);

    res.status(201).json({
      message: 'Plantilla subida correctamente',
      template: template.toJSON()
    });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// DELETE /api/templates/:id — Eliminar plantilla
// ============================================================
async function remove(req, res, next) {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Plantilla no encontrada' });
    }

    await Template.deleteOne({ _id: template._id });

    await AuditLog.logEvent({
      action: 'template_delete',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: template._id,
      resourceType: 'Template',
      details: { name: template.name },
      result: 'success'
    });

    res.json({ message: 'Plantilla eliminada' });

  } catch (error) {
    next(error);
  }
}

// ============================================================
// POST /api/templates/generate/:engagementId — Generar informe
// ============================================================
// Genera un DOCX a partir del engagement y una plantilla
async function generate(req, res, next) {
  try {
    const { engagementId } = req.params;
    const { templateId } = req.body;

    const result = await generateReport(engagementId, templateId);

    await AuditLog.logEvent({
      action: 'report_generate',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: engagementId,
      resourceType: 'engagement',
      details: {
        engagement: result.engagement,
        findings: result.findingsCount,
        filename: result.filename
      },
      result: 'success'
    });

    // Enviar el DOCX como descarga
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.buffer);

  } catch (error) {
    next(error);
  }
}


// ============================================================
// PUT /api/templates/:id — Actualizar plantilla
// ============================================================
async function update(req, res, next) {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Plantilla no encontrada' });
    }

    const { name, description, language, isDefault, imageBorder, imageDefaultWidth, file } = req.body;

    if (name !== undefined) template.name = name;
    if (description !== undefined) template.description = description;
    if (language !== undefined) template.language = language;
    if (isDefault !== undefined) template.isDefault = isDefault;

    // Configuracion de imagenes
    if (imageBorder !== undefined) {
      template.imageBorder = imageBorder || null;
    }
    if (imageDefaultWidth !== undefined) {
      template.imageDefaultWidth = imageDefaultWidth;
    }

    // Si se sube un nuevo archivo
    if (file) {
      template.file = Buffer.from(file, 'base64');
    }

    await template.save();

    await AuditLog.logEvent({
      action: 'template_update',
      userId: req.user._id,
      username: req.user.username,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resourceId: template._id,
      resourceType: 'Template',
      details: { name: template.name },
      result: 'success'
    });

    logger.info('Plantilla actualizada: ' + template.name);

    res.json({
      message: 'Plantilla actualizada correctamente',
      template: template.toJSON()
    });

  } catch (error) {
    next(error);
  }
}

module.exports = { list, upload, remove, update, generate };