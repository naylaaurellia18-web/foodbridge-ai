const { send } = require('../lib/state-store');

module.exports = function handler(req, res) {
  send(res, 200, { status: 'ok', service: 'foodbridge-state-api' });
};
