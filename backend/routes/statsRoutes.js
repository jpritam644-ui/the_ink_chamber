import express from 'express';
import {
  getStats,
  getReadingActivity,
  getGenreStats,
} from '../controllers/statsController.js';

const router = express.Router();

router.get('/', getStats);
router.get('/reading-activity', getReadingActivity);
router.get('/genres', getGenreStats);

export default router;
