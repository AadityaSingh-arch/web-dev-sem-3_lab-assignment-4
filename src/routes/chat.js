const express = require('express');
const { getDb } = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/chat/:room/messages  - last 50 messages of a room
router.get('/:room/messages', async (req, res, next) => {
  try {
    const msgs = await getDb().collection('messages')
      .find({ room: req.params.room }).sort({ createdAt: -1 }).limit(50).toArray();
    res.json(msgs.reverse().map((m) => ({ ...m, _id: m._id.toString() })));
  } catch (err) { next(err); }
});

module.exports = router;
