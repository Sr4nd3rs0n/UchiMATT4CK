const router = require('express').Router();
const { authenticateToken } = require('../middleware/auth');
const { getStats, compareStats } = require('../controllers/dashboardController');

router.use(authenticateToken);

router.get('/stats', getStats);
router.get('/compare', compareStats);

module.exports = router;