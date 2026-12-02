/** Holds the Socket.IO server so controllers/services can emit events without circular imports. */
let ioInstance = null;
export const setIO = (io) => { ioInstance = io; };
export const getIO = () => ioInstance;
export const emitToUser = (userId, event, payload) => {
  if (ioInstance) ioInstance.to(`user:${userId}`).emit(event, payload);
};
export const emitToRoom = (roomKey, event, payload) => {
  if (ioInstance) ioInstance.to(roomKey).emit(event, payload);
};
