const express = require('express');
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { activityLog } = require('../events/appEvents');

const router = express.Router();
router.use(authenticate, authorize('admin')); // RBAC: admin only

// GET /api/admin/users
router.get('/users', async (req, res, next) => {
  try {
    const users = await getDb().collection('users').find({}, { projection: { password: 0 } }).toArray();
    res.json(users.map((u) => ({ ...u, _id: u._id.toString() })));
  } catch (err) { next(err); }
});

// PATCH /api/admin/users/:id/role   body: { role: "admin" | "user" }
router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body || {};
    if (!['admin', 'user'].includes(role)) return res.status(400).json({ message: 'role must be admin or user' });
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid user id' });
    const r = await getDb().collection('users').updateOne({ _id: new ObjectId(req.params.id) }, { $set: { role } });
    if (!r.matchedCount) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'Role updated', id: req.params.id, role });
  } catch (err) { next(err); }
});

// GET /api/admin/activity  (data collected by the EventEmitter listeners)
router.get('/activity', (req, res) => {
  res.json(activityLog.slice().reverse());
});

module.exports = router;
