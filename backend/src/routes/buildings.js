const express = require('express');
const router = express.Router();
const controller = require('../controllers/buildingController');

router.post('/', controller.createBuilding);
router.get('/:id', controller.getBuilding);
router.put('/:id', controller.updateBuilding);
router.delete('/:id', controller.deleteBuilding);
router.get('/nearby', controller.getNearby);

module.exports = router;
