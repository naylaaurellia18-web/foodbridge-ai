const fs = require('fs');
const os = require('os');
const path = require('path');

const STATE_PATH = path.join(os.tmpdir(), 'foodbridge_state.json');
const STATE_KEY = process.env.FB_STATE_KEY || 'foodbridge:state';

function nowIso() {
  return new Date().toISOString();
}

function emptyState() {
  return {
    state: {
      fb_users: [],
      fb_mbg: [],
      fb_panti: [],
      fb_tps: [],
      fb_surplus: [],
      fb_logs: [],
      fb_notif: [],
      fb_alloc: [],
    },
    updatedAt: nowIso(),
  };
}

function normalize(data) {
  if (data && data.state && typeof data.state === 'object') return data;
  return emptyState();
}

function readTmp() {
  try {
    return normalize(JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')));
  } catch (_) {
    return emptyState();
  }
}

function writeTmp(data) {
  try { fs.writeFileSync(STATE_PATH, JSON.stringify(data), 'utf8'); } catch (_) {}
  return data;
}

function hasTurso() {
  return !!(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN);
}

function hasKv() {
  return !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

let tursoClient;
async function getTurso() {
  if (!tursoClient) {
    const mod = await import('@libsql/client/web');
    tursoClient = mod.createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
    await tursoClient.execute('CREATE TABLE IF NOT EXISTS fb_state (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL, updated_at TEXT NOT NULL)');
  }
  return tursoClient;
}

async function getKv() {
  const mod = await import('@vercel/kv');
  return mod.kv;
}

async function readState() {
  if (hasTurso()) {
    try {
      const db = await getTurso();
      const res = await db.execute({ sql: 'SELECT data, updated_at FROM fb_state WHERE id = 1' });
      if (res.rows && res.rows.length && res.rows[0].data) {
        return normalize(JSON.parse(String(res.rows[0].data)));
      }
      return emptyState();
    } catch (_) {}
  }
  if (hasKv()) {
    try {
      const data = await (await getKv()).get(STATE_KEY);
      if (data) return normalize(typeof data === 'string' ? JSON.parse(data) : data);
    } catch (_) {}
  }
  return readTmp();
}

async function writeState(payload) {
  const state = payload && typeof payload.state === 'object' && payload.state ? payload.state : {};
  const data = {
    state,
    updatedAt: payload && payload.updatedAt ? payload.updatedAt : nowIso(),
  };
  if (hasTurso()) {
    try {
      const db = await getTurso();
      await db.execute({
        sql: 'INSERT INTO fb_state (id, data, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
        args: [JSON.stringify(data), data.updatedAt],
      });
      writeTmp(data);
      return data;
    } catch (_) {}
  }
  if (hasKv()) {
    try {
      await (await getKv()).set(STATE_KEY, data);
      writeTmp(data);
      return data;
    } catch (_) {}
  }
  return writeTmp(data);
}

async function storageInfo() {
  if (hasTurso()) {
    try {
      const db = await getTurso();
      await db.execute('SELECT 1 AS ok');
      return { mode: 'turso', persistent: true, key: STATE_KEY };
    } catch (err) {
      return { mode: 'turso-fallback', persistent: false, key: STATE_KEY, error: String(err && err.message || err) };
    }
  }
  if (hasKv()) {
    try {
      const kv = await getKv();
      await kv.set(`${STATE_KEY}:ping`, { t: nowIso() });
      const v = await kv.get(`${STATE_KEY}:ping`);
      return { mode: 'vercel-kv', persistent: !!v, key: STATE_KEY };
    } catch (err) {
      return { mode: 'tmp-fallback', persistent: false, key: STATE_KEY, error: String(err && err.message || err) };
    }
  }
  return { mode: 'tmp', persistent: false, key: STATE_KEY };
}

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(raw || '{}');
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch (_) {
        resolve({});
      }
    });
  });
}

module.exports = { readState, writeState, send, readBody, storageInfo };
