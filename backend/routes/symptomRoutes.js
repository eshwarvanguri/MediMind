// routes/symptomRoutes.js
const express = require('express');
const router = express.Router();
const { list, create, remove } = require('../controllers/symptomController');
const { protect } = require('../middleware/authMiddleware');

router.get('/', protect, list);
router.post('/', protect, create);
router.delete('/:id', protect, remove);

module.exports = router;
