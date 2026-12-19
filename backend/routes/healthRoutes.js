import express from 'express';
import { isMongoConnected } from '../config/db.js';

const router = express.Router();

router.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'The Ink Chamber API',
    database: 'ink_chamber_db',
    storageMode: isMongoConnected() ? 'mongodb' : 'local-archive',
    timestamp: new Date().toISOString(),
  });
});

export default router;
