import { Router } from 'express';
import * as c from '../controllers/practiceController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { audioUpload } from '../middleware/upload.js';
import { aiLimiter, uploadLimiter } from '../middleware/rateLimit.js';
import { historyQuery, idParam, practiceAnalyzeBody, practiceUploadBody } from '../validators/schemas.js';

const r = Router();
r.use(protect);
r.post('/upload', uploadLimiter, audioUpload, validate(practiceUploadBody), c.upload);
r.post('/analyze', aiLimiter, validate(practiceAnalyzeBody), c.analyze);
r.get('/history', validate(historyQuery, 'query'), c.history);
r.get('/latest-analysis', c.latestAnalysis);
r.get('/:id/audio', validate(idParam, 'params'), c.audio);
r.get('/:id', validate(idParam, 'params'), c.getOne);
r.delete('/:id', validate(idParam, 'params'), c.remove);
export default r;
