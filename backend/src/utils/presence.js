/** In-memory online presence (userId -> number of open sockets). Single-server only; use Redis adapter to scale out. */
const online = new Map();
export const markOnline = (id) => online.set(String(id), (online.get(String(id)) || 0) + 1);
export const markOffline = (id) => {
  const n = (online.get(String(id)) || 1) - 1;
  if (n <= 0) online.delete(String(id)); else online.set(String(id), n);
};
export const isOnline = (id) => online.has(String(id));
