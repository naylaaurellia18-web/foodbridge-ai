const { send, storageInfo } = require('../lib/state-store');

module.exports = async function handler(req, res) {
  const info = await storageInfo();
  send(res, 200, { status: 'ok', service: 'foodbridge-state-api', storage: info });
};
