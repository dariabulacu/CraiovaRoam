const express = require('express');
const router = express.Router();
const controller = require('../controllers/locationInfoController');

// Order matters! Put specific routes before parameterized routes
router.post('/sendlocationinfo', controller.sendLocationInfo);

module.exports = router;
