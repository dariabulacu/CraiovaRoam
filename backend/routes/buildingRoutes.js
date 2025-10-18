import express from 'express';
import { createBuilding, getBuilding, updateBuilding, deleteBuilding, getNearby } from '../controllers/buildingController.js';

const router = express.Router();

// Important: place /nearby before /:id
router.get('/nearby', getNearby);
router.post('/', createBuilding);
router.get('/:id', getBuilding);
router.put('/:id', updateBuilding);
router.delete('/:id', deleteBuilding);

export default router;
