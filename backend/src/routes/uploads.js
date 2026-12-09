const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const uploadController = require('../controllers/uploadController');

// POST — Subir imagen de evidencia
router.post('/evidence', authenticateToken, uploadController.uploadMiddleware, uploadController.uploadImage);

// GET — Servir imagen de evidencia (sin auth para que el editor la cargue)
router.get('/evidence/:filename', uploadController.getImage);

module.exports = router;
