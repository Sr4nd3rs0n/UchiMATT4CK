const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const searchController = require('../controllers/searchController');

// GET /api/search?q=texto
router.get('/', authenticateToken, searchController.search);

module.exports = router;
