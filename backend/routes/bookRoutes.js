import express from 'express';
import {
  getBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
  getRandomBook,
  markBookViewed,
  clearBookViews,
} from '../controllers/bookController.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = express.Router();

router.get('/', getBooks);
router.get('/random', getRandomBook);
router.post('/views/clear', clearBookViews);
router.post('/', createBook);
router.post('/:id/view', validateObjectId('id'), markBookViewed);
router.get('/:id', validateObjectId('id'), getBookById);
router.put('/:id', validateObjectId('id'), updateBook);
router.delete('/:id', validateObjectId('id'), deleteBook);

export default router;
