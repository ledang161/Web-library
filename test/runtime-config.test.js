const { test } = require('node:test');
const assert = require('node:assert/strict');
const { origin, serverConfig, allowedRequestOrigin } = require('../lib/runtime-config');

test('Runtime origins are exact, explicit and compatible with local/HTTPS configuration', () => {
  const keys = ['APP_ORIGIN', 'APP_ORIGIN_ALIASES', 'HOST', 'PORT', 'NODE_ENV'];
  const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  try {
    for (const key of keys) delete process.env[key];
    assert.deepEqual(serverConfig(), {host: '127.0.0.1', port: 3000, publicOrigin: 'http://localhost:3000'});
    process.env.APP_ORIGIN = 'http://uniborrow.com';
    process.env.APP_ORIGIN_ALIASES = 'http://localhost,http://127.0.0.1';
    process.env.PORT = '80';
    assert.equal(serverConfig().publicOrigin, 'http://uniborrow.com');
    assert.equal(allowedRequestOrigin('http://uniborrow.com'), true);
    assert.equal(allowedRequestOrigin('http://localhost'), true);
    assert.equal(allowedRequestOrigin('http://uniborrow.com.attacker.invalid'), false);
    assert.equal(allowedRequestOrigin('https://uniborrow.com'), false);
    assert.equal(allowedRequestOrigin('http://uniborrow.com:3000'), false);
    for (const value of ['http://uniborrow.com/', 'http://uniborrow.com/path', 'ftp://uniborrow.com', 'https://user:pass@uniborrow.com', 'null', '*'])
      assert.throws(() => origin(value));
    process.env.PORT = '-1';
    assert.throws(serverConfig, /PORT/);
    process.env.PORT = '80';
    process.env.NODE_ENV = 'production';
    assert.throws(serverConfig, /HTTPS/);
    process.env.APP_ORIGIN = 'https://uniborrow.com';
    process.env.PORT = '3000';
    assert.equal(serverConfig().publicOrigin, 'https://uniborrow.com');
  } finally {
    for (const key of keys) if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
  }
});
