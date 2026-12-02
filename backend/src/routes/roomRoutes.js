import { Router } from 'express';
import * as c from '../controllers/roomController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { codeParam, createRoomSchema, inviteSchema, joinRoomSchema } from '../validators/schemas.js';

const r = Router();
r.use(protect);
r.get('/', c.list);
r.get('/ice-config', c.iceConfig);
r.post('/', validate(createRoomSchema), c.create);
r.post('/join', validate(joinRoomSchema), c.join);
r.get('/:code', validate(codeParam, 'params'), c.get);
r.post('/:code/invite', validate(codeParam, 'params'), validate(inviteSchema), c.invite);
r.post('/:code/leave', validate(codeParam, 'params'), c.leave);
r.post('/:code/end', validate(codeParam, 'params'), c.end);
export default r;
