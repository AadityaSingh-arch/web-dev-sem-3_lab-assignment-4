const { Server } = require('socket.io');
const { getDb } = require('../config/db');
const { extractToken, verify } = require('../utils/token');
const { appEvents } = require('../events/appEvents');

const DEFAULT_ROOM = 'general';
const cleanRoom = (r) => String(r || DEFAULT_ROOM).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30) || DEFAULT_ROOM;

function initSocket(httpServer) {
  const io = new Server(httpServer);

  // JWT authentication for sockets
  io.use((socket, next) => {
    const token = (socket.handshake.auth && socket.handshake.auth.token) || extractToken(socket.handshake.headers);
    if (!token) return next(new Error('No token provided'));
    try {
      socket.user = verify(token);
      next();
    } catch (e) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    console.log(`User connected: ${socket.id}`);

    const join = async (roomName) => {
      const room = cleanRoom(roomName);
      socket.join(room);
      console.log(`${socket.id} joined room ${room}`);
      appEvents.emit('chat:join', { room, username: socket.user.username });
      // send history, then announce
      try {
        const history = await getDb().collection('messages').find({ room }).sort({ createdAt: -1 }).limit(20).toArray();
        socket.emit('history', { room, messages: history.reverse().map((m) => ({ username: m.username, text: m.text, createdAt: m.createdAt })) });
      } catch (e) { /* history is best effort */ }
      socket.to(room).emit('system', { room, text: `${socket.user.username} joined ${room}` });
    };

    await join(DEFAULT_ROOM);

    socket.on('joinRoom', (room) => join(room));

    socket.on('leaveRoom', (room) => {
      const r = cleanRoom(room);
      socket.leave(r);
      socket.to(r).emit('system', { room: r, text: `${socket.user.username} left ${r}` });
    });

    socket.on('chatMessage', async ({ room, text } = {}) => {
      const r = cleanRoom(room);
      const body = String(text || '').trim().slice(0, 1000);
      if (!body || !socket.rooms.has(r)) return;
      const msg = { room: r, userId: socket.user.id, username: socket.user.username, text: body, createdAt: new Date() };
      try { await getDb().collection('messages').insertOne({ ...msg }); } catch (e) { console.error('[chat] save failed', e.message); }
      console.log(`[${r}] ${msg.username}: ${msg.text}`);
      appEvents.emit('chat:message', msg);
      io.to(r).emit('chatMessage', { room: r, username: msg.username, text: msg.text, createdAt: msg.createdAt });
    });

    socket.on('typing', (room) => {
      const r = cleanRoom(room);
      socket.to(r).emit('typing', { room: r, username: socket.user.username });
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id} (${socket.user.username})`);
    });
  });

  return io;
}

module.exports = { initSocket };
