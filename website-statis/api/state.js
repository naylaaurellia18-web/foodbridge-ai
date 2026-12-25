const { readState, writeState, send, readBody, storageInfo } = require('../lib/state-store');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method === 'GET') return send(res, 200, await readState());
  if (req.method === 'POST') return send(res, 200, await writeState(await readBody(req)));
  return send(res, 405, { error: 'method_not_allowed' });
};
