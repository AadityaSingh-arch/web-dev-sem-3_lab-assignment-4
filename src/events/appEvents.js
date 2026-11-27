// Event-driven features using Node.js EventEmitter
const EventEmitter = require('events');

class AppEvents extends EventEmitter {}
const appEvents = new AppEvents();

const activityLog = []; // in-memory recent activity (last 100)
const MAX_LOG = 100;

function record(type, data) {
  activityLog.push({ type, data, at: new Date().toISOString() });
  if (activityLog.length > MAX_LOG) activityLog.shift();
}

appEvents.on('user:registered', (u) => {
  console.log(`[event] user registered: ${u.username} <${u.email}>`);
  record('user:registered', { id: u.id, username: u.username });
});
appEvents.on('user:login', (u) => {
  console.log(`[event] user logged in: ${u.username}`);
  record('user:login', { id: u.id, username: u.username });
});
appEvents.on('user:login_failed', (info) => {
  console.warn(`[event] failed login attempt for ${info.email}`);
  record('user:login_failed', { email: info.email });
});
appEvents.on('note:created', (n) => {
  console.log(`[event] note created: "${n.title}" by ${n.owner}`);
  record('note:created', { id: n._id, owner: n.owner });
});
appEvents.on('note:deleted', (n) => {
  console.log(`[event] note deleted: ${n.id} by ${n.by}`);
  record('note:deleted', n);
});
appEvents.on('chat:message', (m) => {
  record('chat:message', { room: m.room, username: m.username });
});
appEvents.on('chat:join', (j) => {
  record('chat:join', j);
});

module.exports = { appEvents, activityLog };
