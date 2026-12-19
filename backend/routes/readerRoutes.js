import express from 'express';
import {
  getFreeCatalog,
  getFreeItemDetails,
  getFreeText,
  searchFreePdfs,
  streamFreePdf,
} from '../controllers/readerController.js';

const router = express.Router();

router.get('/search', searchFreePdfs);
router.get('/catalog', getFreeCatalog);
router.get('/item/:identifier', getFreeItemDetails);
router.get('/stream/:identifier/:filename', streamFreePdf);
router.get('/text/:identifier/:filename', getFreeText);

export default router;
