import express from 'express';
import {
  getJournalEntries,
  createJournalEntry,
  updateJournalEntry,
  deleteJournalEntry,
} from '../controllers/journalController.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = express.Router();

router.get('/', getJournalEntries);
router.post('/', createJournalEntry);
router.put('/:id', validateObjectId('id'), updateJournalEntry);
router.delete('/:id', validateObjectId('id'), deleteJournalEntry);

export default router;
