/** Strips MongoDB operator injection ($ keys / dotted keys) from body, query and params. */
const clean = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) delete obj[key];
    else clean(obj[key]);
  }
  return obj;
};

export default (req, _res, next) => {
  clean(req.body);
  clean(req.params);
  if (req.query && typeof req.query === 'object') clean(req.query);
  next();
};
