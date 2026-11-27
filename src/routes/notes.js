const express = require('express');
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { appEvents } = require('../events/appEvents');

const router = express.Router();
router.use(authenticate); // every notes route is protected

const isId = (id) => /^[a-f\d]{24}$/i.test(id);
const notes = () => getDb().collection('notes');
// Users only touch their own notes; admins can touch any note
const scope = (req, id) => (req.user.role === 'admin' ? { _id: new ObjectId(id) } : { _id: new ObjectId(id), owner: req.user.id });
const out = (n) => ({ ...n, _id: n._id.toString() });

// POST /api/notes
router.post('/', async (req, res, next) => {
  try {
    const { title, content } = req.body || {};
    if (!title || !content) return res.status(400).json({ message: 'title and content are required' });
    const now = new Date();
    const doc = { title: String(title), content: String(content), owner: req.user.id, createdAt: now, updatedAt: now };
    const r = await notes().insertOne(doc);
    const created = { _id: r.insertedId.toString(), ...doc };
    appEvents.emit('note:created', created);
    res.status(201).json(created);
  } catch (err) { next(err); }
});

// GET /api/notes  (own notes)
router.get('/', async (req, res, next) => {
  try {
    const list = await notes().find({ owner: req.user.id }).sort({ createdAt: 1 }).toArray();
    res.json(list.map(out));
  } catch (err) { next(err); }
});

// GET /api/notes/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: 'Invalid note id' });
    const note = await notes().findOne(scope(req, req.params.id));
    if (!note) return res.status(404).json({ message: 'Note not found' });
    res.json(out(note));
  } catch (err) { next(err); }
});

// PUT /api/notes/:id
router.put('/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: 'Invalid note id' });
    const { title, content } = req.body || {};
    if (!title && !content) return res.status(400).json({ message: 'Provide title and/or content' });
    const $set = { updatedAt: new Date() };
    if (title) $set.title = String(title);
    if (content) $set.content = String(content);
    const r = await notes().updateOne(scope(req, req.params.id), { $set });
    if (!r.matchedCount) return res.status(404).json({ message: 'Note not found' });
    const note = await notes().findOne({ _id: new ObjectId(req.params.id) });
    res.json(out(note));
  } catch (err) { next(err); }
});

// DELETE /api/notes/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: 'Invalid note id' });
    const r = await notes().deleteOne(scope(req, req.params.id));
    if (!r.deletedCount) return res.status(404).json({ message: 'Note not found' });
    appEvents.emit('note:deleted', { id: req.params.id, by: req.user.username });
    res.json({ message: 'Note deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
