const express = require('express');
const bcrypt = require('bcrypt');
const { getDb } = require('../config/db');
const { signToken } = require('../utils/token');
const { authenticate } = require('../middleware/auth');
const { appEvents } = require('../events/appEvents');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/signup
router.post('/signup', async (req, res, next) => {
  try {
    const { username, email, password } = req.body || {};
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'username, email and password are required' });
    }
    if (!EMAIL_RE.test(email)) return res.status(400).json({ message: 'Invalid email format' });
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const users = getDb().collection('users');
    const cleanEmail = String(email).toLowerCase().trim();
    const cleanName = String(username).trim();

    const exists = await users.findOne({ $or: [{ email: cleanEmail }, { username: cleanName }] });
    if (exists) return res.status(409).json({ message: 'Username or email already in use' });

    const admins = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    const role = admins.includes(cleanEmail) ? 'admin' : 'user'; // role can never be self-assigned

    const hash = await bcrypt.hash(String(password), parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10);
    const result = await users.insertOne({
      username: cleanName,
      email: cleanEmail,
      password: hash,
      role,
      createdAt: new Date(),
    });

    const id = result.insertedId.toString();
    appEvents.emit('user:registered', { id, username: cleanName, email: cleanEmail });
    res.status(201).json({ message: 'User registered', id, username: cleanName, email: cleanEmail });
  } catch (err) {
    if (err && err.code === 11000) return res.status(409).json({ message: 'Username or email already in use' });
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'email and password are required' });

    const cleanEmail = String(email).toLowerCase().trim();
    const user = await getDb().collection('users').findOne({ email: cleanEmail });
    const ok = user && (await bcrypt.compare(String(password), user.password));
    if (!ok) {
      appEvents.emit('user:login_failed', { email: cleanEmail });
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken(user);
    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 1000,
    });
    appEvents.emit('user:login', { id: user._id.toString(), username: user.username });
    res.status(200).json({ message: 'Login successful', token });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out' });
});

// GET /api/auth/me  (protected)
router.get('/me', authenticate, (req, res) => {
  const { id, username, role } = req.user;
  res.json({ id, username, role });
});

module.exports = router;
