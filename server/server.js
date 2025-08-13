import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import axios from 'axios';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;
const DB_PATH = process.env.DB_PATH || './data.db';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const JWT_SECRET = process.env.JWT_SECRET || 'change_this';
const BONUS_AMOUNT = Number(process.env.BONUS_AMOUNT || 679);
const BONUS_MIN_DEPOSIT = Number(process.env.BONUS_MIN_DEPOSIT || 30);

app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json());
app.use(morgan('dev'));

const db = new Database(DB_PATH);

// init
function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      language TEXT DEFAULT 'pt-BR',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      bonus_claimed INTEGER DEFAULT 0,
      bonus_pending REAL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL, -- deposit | withdraw | bonus
      amount REAL NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);
}
if (process.argv.includes('--init-db')) { initDb(); console.log('DB initialized'); process.exit(0); }
initDb();

function makeToken(user) { return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' }); }
function auth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'missing token' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); } catch(e){ return res.status(401).json({ error: 'invalid token' }); }
}
function getUserById(id){ return db.prepare('SELECT * FROM users WHERE id = ?').get(id); }
function getWallet(userId){
  const deposits = db.prepare("SELECT IFNULL(SUM(amount),0) as s FROM transactions WHERE user_id=? AND type='deposit'").get(userId).s || 0;
  const withdrawals = db.prepare("SELECT IFNULL(SUM(amount),0) as s FROM transactions WHERE user_id=? AND type='withdraw'").get(userId).s || 0;
  const bonuses = db.prepare("SELECT IFNULL(SUM(amount),0) as s FROM transactions WHERE user_id=? AND type='bonus'").get(userId).s || 0;
  const balance = deposits + bonuses - withdrawals;
  const u = getUserById(userId);
  return { balance, totalDeposits: deposits, totalWithdrawals: withdrawals, totalBonuses: bonuses, bonusPending: u?.bonus_pending ? Number(u.bonus_pending) : 0, bonusClaimed: !!u?.bonus_claimed }
}
function checkAndSetBonus(userId){
  const u = getUserById(userId);
  const wallet = getWallet(userId);
  if (u.language === 'ar-SA' && wallet.totalDeposits >= BONUS_MIN_DEPOSIT && !u.bonus_claimed && !u.bonus_pending){
    db.prepare('UPDATE users SET bonus_pending = ? WHERE id = ?').run(BONUS_AMOUNT, userId);
  }
}

// auth routes
app.post('/api/signup', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return res.status(400).json({ error: 'email already registered' });
  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare('INSERT INTO users (email, password_hash) VALUES (?,?)').run(email, hash);
  const user = getUserById(info.lastInsertRowid);
  const token = makeToken(user);
  res.json({ token, user: { id: user.id, email: user.email, language: user.language } });
});
app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) return res.status(400).json({ error: 'invalid credentials' });
  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) return res.status(400).json({ error: 'invalid credentials' });
  const token = makeToken(user);
  res.json({ token, user: { id: user.id, email: user.email, language: user.language } });
});
app.get('/api/me', auth, (req, res) => { const u = getUserById(req.user.id); res.json({ id: u.id, email: u.email, language: u.language }); });

// wallet
app.get('/api/wallet', auth, (req, res) => { checkAndSetBonus(req.user.id); res.json(getWallet(req.user.id)); });
app.post('/api/deposit', auth, (req, res) => {
  const { amount } = req.body || {}; const a = Number(amount);
  if (!Number.isFinite(a) || a <= 0) return res.status(400).json({ error: 'invalid amount' });
  db.prepare('INSERT INTO transactions (user_id, type, amount) VALUES (?,?,?)').run(req.user.id, 'deposit', a);
  checkAndSetBonus(req.user.id); res.json(getWallet(req.user.id));
});
app.post('/api/withdraw', auth, (req, res) => {
  const { amount } = req.body || {}; const a = Number(amount);
  if (!Number.isFinite(a) || a <= 0) return res.status(400).json({ error: 'invalid amount' });
  const wallet = getWallet(req.user.id);
  if (a > wallet.balance) return res.status(400).json({ error: 'insufficient balance' });
  db.prepare('INSERT INTO transactions (user_id, type, amount) VALUES (?,?,?)').run(req.user.id, 'withdraw', a);
  res.json(getWallet(req.user.id));
});
app.post('/api/bonus/redeem', auth, (req, res) => {
  const u = getUserById(req.user.id);
  if (!u.bonus_pending || u.bonus_pending <= 0) return res.status(400).json({ error: 'no bonus available' });
  db.prepare('INSERT INTO transactions (user_id, type, amount) VALUES (?,?,?)').run(req.user.id, 'bonus', u.bonus_pending);
  db.prepare('UPDATE users SET bonus_pending = 0, bonus_claimed = 1 WHERE id = ?').run(req.user.id);
  res.json(getWallet(req.user.id));
});

// settings
app.post('/api/settings/language', auth, (req, res) => {
  const { language } = req.body || {};
  if (!['pt-BR','ar-SA'].includes(language)) return res.status(400).json({ error: 'invalid language' });
  db.prepare('UPDATE users SET language = ? WHERE id = ?').run(language, req.user.id); checkAndSetBonus(req.user.id); res.json({ ok:true, language });
});

// Pixup integration (placeholder - uses env vars)
const PIXUP_CLIENT_ID = process.env.PIXUP_CLIENT_ID || '';
const PIXUP_CLIENT_SECRET = process.env.PIXUP_CLIENT_SECRET || '';
const PIXUP_API_BASE = process.env.PIXUP_API_BASE || 'https://api.pixupbr.com';
let _pixupToken = null; let _pixupTokenExp = 0;
async function getPixupToken(){
  const now = Date.now()/1000;
  if (_pixupToken && _pixupTokenExp > now + 30) return _pixupToken;
  if (!PIXUP_CLIENT_ID || !PIXUP_CLIENT_SECRET) throw new Error('pixup creds missing');
  const resp = await fetch(`${PIXUP_API_BASE}/oauth/token`, {
    method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ client_id: PIXUP_CLIENT_ID, client_secret: PIXUP_CLIENT_SECRET, grant_type: 'client_credentials' })
  });
  if (!resp.ok) throw new Error('pixup token error');
  const data = await resp.json();
  _pixupToken = data.access_token; _pixupTokenExp = (Date.now()/1000) + (data.expires_in || 3600);
  return _pixupToken;
}
app.post('/api/pixup/create-charge', auth, async (req,res)=>{
  try{
    const { amount, description } = req.body || {}; const a = Number(amount);
    if (!Number.isFinite(a) || a <= 0) return res.status(400).json({ error: 'invalid amount' });
    const token = await getPixupToken();
    const body = { amount: a, currency: 'BRL', external_id: `tkwinn_${req.user.id}_${Date.now()}`, description: description||'Depósito tkwinn', payer: { email: req.user.email } };
    const r = await fetch(`${PIXUP_API_BASE}/charges`, { method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(body) });
    if (!r.ok){ const txt = await r.text(); return res.status(400).json({ error: 'pixup create error', detail: txt }); }
    const charge = await r.json();
    db.prepare('INSERT INTO transactions (user_id, type, amount) VALUES (?,?,?)').run(req.user.id, 'deposit', 0);
    res.json({ charge });
  }catch(e){ console.error(e); res.status(500).json({ error: e.message }); }
});
app.post('/api/pixup/webhook', express.json(), (req,res)=>{
  try{
    const ev = req.body || {};
    const external_id = ev?.data?.external_id || ev?.data?.id || null;
    const status = ev?.data?.status || ev?.status || ev?.type;
    const amount = Number(ev?.data?.amount || ev?.data?.value || 0);
    if (!external_id) return res.status(400).end();
    const parts = external_id.split('_'); const userId = Number(parts[1]) || null;
    if (status === 'paid' || status === 'charge.paid' || ev?.data?.paid === true){ if (userId){ db.prepare('INSERT INTO transactions (user_id, type, amount) VALUES (?,?,?)').run(userId, 'deposit', amount); checkAndSetBonus(userId); } }
    res.json({ ok:true });
  }catch(e){ console.error('webhook error', e); res.status(500).end(); }
});

// PG Soft placeholders (env-based)
const PGSOFT_AGENT = process.env.PGSOFT_AGENT || '';
const PGSOFT_API_KEY = process.env.PGSOFT_API_KEY || '';
const PGSOFT_BASE_URL = process.env.PGSOFT_BASE_URL || 'https://example.pgsoftapi.com';
function pgAuthHeader(){ const s = Buffer.from(PGSOFT_AGENT + ':' + PGSOFT_API_KEY).toString('base64'); return { 'Authorization': 'Basic ' + s }; }

app.get('/api/pgsoft/check-online', auth, async (req,res)=>{
  try{
    const username = req.query.username || req.user.email;
    // In production: call provider. Here we return a mocked ok response if creds present
    if (!PGSOFT_AGENT || !PGSOFT_API_KEY) return res.json({ online: true, note: 'mock (no creds set)' });
    const resp = await axios.get(`${PGSOFT_BASE_URL}/seamless/checkOnlineStatus`, { params:{ productId:'PGSOFT', username }, headers: pgAuthHeader() });
    res.json(resp.data);
  }catch(e){ console.error(e); res.status(500).json({ error:'pgsoft error' }); }
});

app.post('/api/pgsoft/free-game', auth, async (req,res)=>{
  try{
    const body = req.body || {};
    if (!PGSOFT_AGENT || !PGSOFT_API_KEY) return res.json({ ok:true, note:'mock granted' });
    const r = await axios.post(`${PGSOFT_BASE_URL}/seamless/free-game`, body, { headers:{ ...pgAuthHeader(), 'Content-Type':'application/json' } });
    res.json(r.data);
  }catch(e){ console.error(e); res.status(500).json({ error:'pgsoft error' }); }
});

// Mock games list (will be used by frontend)
app.get('/api/games', auth, (req,res)=>{
  res.json([
    { id:'pg_fortune_tiger', name:'Fortune Tiger', provider:'PGSOFT', img:'/assets/g1.jpg' },
    { id:'pg_fortune_dragon', name:'Fortune Dragon', provider:'PGSOFT', img:'/assets/g2.jpg' },
    { id:'pg_fortune_rabbit', name:'Fortune Rabbit', provider:'PGSOFT', img:'/assets/g3.jpg' }
  ]);
});

app.listen(PORT, ()=> console.log(`tkwinn server listening on http://localhost:${PORT}`));
