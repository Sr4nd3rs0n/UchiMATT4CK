const router = require('express').Router();
const imagesController = require('../controllers/imagesController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.post('/', imagesController.create);
router.get('/:id', imagesController.getById);
router.get('/:id/raw', imagesController.getRaw);
router.delete('/:id', imagesController.remove);

module.exports = router;
