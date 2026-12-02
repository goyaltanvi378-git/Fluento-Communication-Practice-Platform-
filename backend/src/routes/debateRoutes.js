import { Router } from 'express';
import * as c from '../controllers/debateController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { argumentSchema, createDebateSchema, idParam, inviteSchema, joinDebateSchema } from '../validators/schemas.js';

const r = Router();
r.use(protect);
r.get('/', c.history);
r.get('/open', c.open);
r.post('/', validate(createDebateSchema), c.create);
r.get('/:id', validate(idParam, 'params'), c.get);
r.post('/:id/join', validate(idParam, 'params'), validate(joinDebateSchema), c.join);
r.post('/:id/invite', validate(idParam, 'params'), validate(inviteSchema), c.invite);
r.post('/:id/start', validate(idParam, 'params'), c.start);
r.post('/:id/arguments', validate(idParam, 'params'), validate(argumentSchema), c.submitArgument);
r.post('/:id/end', aiLimiter, validate(idParam, 'params'), c.end);
export default r;
