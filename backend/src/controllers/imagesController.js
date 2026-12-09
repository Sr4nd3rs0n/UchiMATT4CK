'use strict';

const { Image, Engagement } = require('../models');
const logger = require('../config/logger');

const MAX_IMAGE_SIZE = 16 * 1024 * 1024 - 64 * 1024;
const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];

exports.create = async (req, res) => {
  try {
    const { value, name, engagementId } = req.body;

    if (!value || typeof value !== 'string') {
      return res.status(400).json({ error: 'Se requiere el campo "value" (data URI)' });
    }

    // VULN-03: validar MIME type
    const mimeMatch = value.match(/^data:([^;]+);base64,/);
    if (!mimeMatch || !ALLOWED_MIME.includes(mimeMatch[1])) {
      return res.status(400).json({ error: 'Solo se permiten imágenes PNG, JPEG, GIF, WebP, SVG' });
    }

    if (value.length > MAX_IMAGE_SIZE) {
      return res.status(413).json({ error: 'Imagen demasiado grande (máximo ~16 MB)' });
    }

    // VULN-04: verificar que el usuario pertenece al engagement
    if (engagementId) {
      const eng = await Engagement.findById(engagementId);
      if (eng && !eng.isTeamMember(req.user._id) && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'No perteneces a este engagement' });
      }
    }

    try {
      const image = await Image.create({ value, name: name || '', engagementId });
      return res.status(201).json({ _id: image._id });
    } catch (err) {
      if (err.code === 11000) {
        const existing = await Image.findOne({ value });
        if (existing) {
          if (engagementId && !existing.engagementId?.equals(engagementId)) {
            // VULN-04: no reasignar si no pertenece al engagement original
            if (existing.engagementId) {
              const origEng = await Engagement.findById(existing.engagementId);
              if (origEng && !origEng.isTeamMember(req.user._id) && req.user.role !== 'admin') {
                return res.status(201).json({ _id: existing._id });
              }
            }
            existing.engagementId = engagementId;
            await existing.save();
          }
          return res.status(201).json({ _id: existing._id });
        }
      }
      throw err;
    }
  } catch (err) {
    logger.error('Error creating image:', err);
    res.status(500).json({ error: 'Error al guardar imagen' });
  }
};

exports.getById = async (req, res) => {
  try {
    const image = await Image.findById(req.params.id).select('value name engagementId');
    if (!image) {
      return res.status(404).json({ error: 'Imagen no encontrada' });
    }
    if (image.engagementId && req.user.role !== 'admin') {
      const eng = await Engagement.findById(image.engagementId);
      if (eng && !eng.isTeamMember(req.user._id)) {
        return res.status(403).json({ error: 'No tienes acceso a esta imagen' });
      }
    }
    res.json(image);
  } catch {
    res.status(500).json({ error: 'Error al obtener imagen' });
  }
};

exports.getRaw = async (req, res) => {
  try {
    const image = await Image.findById(req.params.id).select('value engagementId');
    if (!image) {
      return res.status(404).json({ error: 'Imagen no encontrada' });
    }
    if (image.engagementId && req.user.role !== 'admin') {
      const eng = await Engagement.findById(image.engagementId);
      if (eng && !eng.isTeamMember(req.user._id)) {
        return res.status(403).json({ error: 'No tienes acceso a esta imagen' });
      }
    }

    const matches = image.value.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches) {
      return res.status(400).json({ error: 'Formato de imagen inválido' });
    }

    const contentType = matches[1];
    const buffer = Buffer.from(matches[2], 'base64');

    // VULN-03: forzar Content-Type seguro y prevenir MIME sniffing
    const safeMime = ALLOWED_MIME.includes(contentType) ? contentType : 'application/octet-stream';
    res.set('Content-Type', safeMime);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "default-src 'none'");
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch {
    res.status(500).json({ error: 'Error al obtener imagen' });
  }
};

exports.remove = async (req, res) => {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) {
      return res.status(404).json({ error: 'Imagen no encontrada' });
    }

    // VULN-04: verificar ownership antes de borrar
    if (image.engagementId && req.user.role !== 'admin') {
      const eng = await Engagement.findById(image.engagementId);
      if (eng && !eng.isTeamMember(req.user._id)) {
        return res.status(403).json({ error: 'No tienes permisos para eliminar esta imagen' });
      }
    }

    await Image.findByIdAndDelete(req.params.id);
    res.json({ message: 'Imagen eliminada' });
  } catch {
    res.status(500).json({ error: 'Error al eliminar imagen' });
  }
};
