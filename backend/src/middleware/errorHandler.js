import { ZodError } from 'zod';
import ApiError from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const notFound = (req, _res, next) => next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`, 'ROUTE_NOT_FOUND'));

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  let status = err.status || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Something went wrong';
  let details = err.details;

  if (err instanceof ZodError) {
    status = 400; code = 'VALIDATION_ERROR'; message = err.issues[0]?.message || 'Invalid input';
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 400; code = 'VALIDATION_ERROR'; message = Object.values(err.errors)[0]?.message || 'Invalid input';
  } else if (err.name === 'CastError') {
    status = 400; code = 'INVALID_ID'; message = 'Invalid identifier supplied';
  } else if (err.code === 11000) {
    status = 409; code = 'DUPLICATE'; const field = Object.keys(err.keyPattern || {})[0] || 'value'; message = `That ${field} is already in use`;
  } else if (err.type === 'entity.parse.failed') {
    status = 400; code = 'INVALID_JSON'; message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'Request body is too large';
  }

  if (!err.isApiError && status >= 500) {
    logger.error(`${err.name}: ${err.message}`, env.isProd ? '' : err.stack);
    if (env.isProd) message = 'Something went wrong on our side. Please try again.';
  }

  res.status(status).json({ success: false, error: { code, message, ...(details ? { details } : {}) } });
};
