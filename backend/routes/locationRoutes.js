const express = require('express');
const router = express.Router();
const { receiveLocation, getLocation } = require('../controllers/locationController');

// POST /api/location - Receive location from frontend
router.post('/location', receiveLocation);

// GET /api/location - Get stored location (for debugging)
router.get('/location', getLocation);

module.exports = router;