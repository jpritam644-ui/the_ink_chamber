import { Router } from 'express';
import {
  getExploreWorkDetail,
  getGenreSuggestions,
  listExploreGenres,
  searchCatalogOnline,
} from '../controllers/exploreController.js';

const router = Router();

router.get('/genres', listExploreGenres);
router.get('/search', searchCatalogOnline);
router.get('/suggestions', getGenreSuggestions);
router.get('/work/:workId', getExploreWorkDetail);

export default router;
