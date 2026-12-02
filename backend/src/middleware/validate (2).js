import ApiError from '../utils/ApiError.js';

/** validate(zodSchema, 'body' | 'query' | 'params') - replaces the source with parsed (coerced) data. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(ApiError.badRequest(details[0] ? `${details[0].field ? `${details[0].field}: ` : ''}${details[0].message}` : 'Invalid input', 'VALIDATION_ERROR', details));
  }
  if (source === 'query') Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true });
  else req[source] = result.data;
  return next();
};
