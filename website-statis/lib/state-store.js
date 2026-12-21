const fs = require('fs');
const os = require('os');
const path = require('path');

const STATE_PATH = path.join(os.tmpdir(), 'foodbridge_state.json');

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

function readState() {
  try {
    const data = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    if (data && data.state && typeof data.state === 'object') return data;
  } catch (_) {}
  return emptyState();
}

function writeState(payload) {
  const state = payload && typeof payload.state === 'object' && payload.state ? payload.state : {};
  const data = {
    state,
    updatedAt: payload && payload.updatedAt ? payload.updatedAt : nowIso(),
  };
  fs.writeFileSync(STATE_PATH, JSON.stringify(data), 'utf8');
  return data;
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

module.exports = { readState, writeState, send, readBody };
