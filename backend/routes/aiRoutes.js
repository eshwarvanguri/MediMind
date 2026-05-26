// routes/aiRoutes.js
const express = require('express');
const router = express.Router();
const { predict, ask, summarize } = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');

router.post('/predict', protect, predict);
router.post('/ask', protect, ask);
router.post('/summarize', protect, summarize);

module.exports = router;
