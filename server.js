// server.js
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import pool from './db.js';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret_in_env';
const ADMIN_SEED = [
  { username: process.env.ADMIN1_USER || 'admin1', password: process.env.ADMIN1_PASS || 'pass1' },
  { username: process.env.ADMIN2_USER || 'admin2', password: process.env.ADMIN2_PASS || 'pass2' },
  { username: process.env.ADMIN3_USER || 'admin3', password: process.env.ADMIN3_PASS || 'pass3' }
];

// initialize DB (create tables, seed admins if no users)
async function initDb() {
  const sql = fs.readFileSync(path.join(process.cwd(),'schema.sql'),'utf8');
  await pool.query(sql);

  // check users count
  const res = await pool.query('SELECT COUNT(*) FROM users');
  if (Number(res.rows[0].count) === 0) {
    console.log('Seeding admin users...');
    for (const a of ADMIN_SEED) {
      const hash = await bcrypt.hash(a.password, 10);
      await pool.query('INSERT INTO users (username, password_hash, role) VALUES ($1,$2,$3)', [a.username, hash, 'admin']);
      console.log(- created ${a.username} / (password from env or default));
    }
    console.log('Admins seeded. Please change passwords if using production.');
  } else {
    console.log('Users exist, skipping admin seeding.');
  }
}
initDb().catch(err => { console.error('DB init error', err); process.exit(1); });

// auth helpers
function signToken(user) {
  return jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '8h' });
}
function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: 'Missing Authorization' });
  const token = header.split(' ')[1];
  try {
    const data = jwt.verify(token, JWT_SECRET);
    req.user = data;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}
function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Requires admin' });
  next();
}

// routes
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'username/password required' });
  const r = await pool.query('SELECT * FROM users WHERE username=$1', [username]);
  const user = r.rows[0];
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const token = signToken(user);
  res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
});

// Create new user (admin only) — optional
app.post('/api/users', authMiddleware, adminOnly, async (req, res) => {
  const { username, password, role } = req.body;
  const hash = await bcrypt.hash(password, 10);
  try {
    const r = await pool.query('INSERT INTO users (username,password_hash,role) VALUES ($1,$2,$3) RETURNING id,username,role', [username, hash, role||'admin']);
    res.json(r.rows[0]);
  } catch (e) {
    res.status(400).json({ error: 'username exists or invalid' });
  }
});

// Workers CRUD
app.get('/api/workers', authMiddleware, async (req, res) => {
  const r = await pool.query('SELECT * FROM workers ORDER BY id DESC');
  res.json(r.rows);
});
app.post('/api/workers', authMiddleware, async (req, res) => {
  const { name, role, org, start_date, duration_months } = req.body;
  const r = await pool.query(
    'INSERT INTO workers (name, role, org, start_date, duration_months, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
    [name, role||'', org, start_date, duration_months||12, req.user.id]
  );
  res.json(r.rows[0]);
});
app.put('/api/workers/:id', authMiddleware, async (req, res) => {
  const id = req.params.id;
  const { name, role, org, start_date, duration_months } = req.body;
  // optionally check created_by or admin
  const r = await pool.query('UPDATE workers SET name=$1, role=$2, org=$3, start_date=$4, duration_months=$5 WHERE id=$6 RETURNING *',
    [name, role, org, start_date, duration_months, id]);
  res.json(r.rows[0]);
});
app.delete('/api/workers/:id', authMiddleware, async (req, res) => {
  const id = req.params.id;
  await pool.query('DELETE FROM workers WHERE id=$1', [id]);
  res.json({ ok: true });
});

// Conclusions CRUD
app.get('/api/conclusions', authMiddleware, async (req, res) => {
  const r = await pool.query('SELECT * FROM conclusions ORDER BY id DESC');
  res.json(r.rows);
});
app.post('/api/conclusions', authMiddleware, async (req, res) => {
  const { name, role, org, start_date, duration_months } = req.body;
  const r = await pool.query(
    'INSERT INTO conclusions (name, role, org, start_date, duration_months, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
    [name, role||'', org, start_date, duration_months||12, req.user.id]
  );
  res.json(r.rows[0]);
});
app.put('/api/conclusions/:id', authMiddleware, async (req, res) => {
  const id = req.params.id;
  const { name, role, org, start_date, duration_months } = req.body;
  const r = await pool.query('UPDATE conclusions SET name=$1, role=$2, org=$3, start_date=$4, duration_months=$5 WHERE id=$6 RETURNING *',
    [name, role, org, start_date, duration_months, id]);
  res.json(r.rows[0]);
});
app.delete('/api/conclusions/:id', authMiddleware, async (req, res) => {
  const id = req.params.id;
  await pool.query('DELETE FROM conclusions WHERE id=$1', [id]);
  res.json({ ok: true });
});

// health
app.get('/api/ping', (req, res) => res.json({ pong: true }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(Server listening on port ${PORT});
});