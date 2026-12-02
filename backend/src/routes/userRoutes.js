import { Router } from 'express';
import * as c from '../controllers/userController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { imageUpload } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { idParam, settingsSchema, updateProfileSchema } from '../validators/schemas.js';

const r = Router();
r.use(protect);
r.patch('/me', validate(updateProfileSchema), c.updateProfile);
r.patch('/me/settings', validate(settingsSchema), c.updateSettings);
r.post('/me/avatar', uploadLimiter, imageUpload, c.uploadAvatar);
r.delete('/me/avatar', c.removeAvatarCtrl);
r.get('/:id', validate(idParam, 'params'), c.getPublicProfile);
export default r;
