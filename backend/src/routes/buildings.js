const express = require('express');
const router = express.Router();
const controller = require('../controllers/buildingController');

// Order matters! Put specific routes before parameterized routes
router.get('/nearby', controller.getNearby);
router.post('/', controller.createBuilding);
router.get('/:id', controller.getBuilding);
router.put('/:id', controller.updateBuilding);
router.delete('/:id', controller.deleteBuilding);

module.exports = router;
