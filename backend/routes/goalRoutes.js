import express from 'express';
import { getGoals, createGoal, updateGoal, deleteGoal } from '../controllers/goalController.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = express.Router();

router.get('/', getGoals);
router.post('/', createGoal);
router.put('/:id', validateObjectId('id'), updateGoal);
router.delete('/:id', validateObjectId('id'), deleteGoal);

export default router;
