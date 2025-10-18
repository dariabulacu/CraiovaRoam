const express = require('express');
const router = express.Router();
const buildings = require('./buildings');

router.get('/', (req, res) => res.send('Welcome to the CraiovaRoam backend API'));

// Mount building routes at /api/buildings
router.use('/buildings', buildings);

module.exports = () => router;