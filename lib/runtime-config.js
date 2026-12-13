"use strict";

function origin(value) {
  const parsed = new URL(value);
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== value)
    throw new Error('Origin phải là http(s)://hostname[:port], không có đường dẫn hoặc dấu / cuối.');
  return parsed.origin;
}

function allowedRequestOrigin(requestOrigin) {
  const configured = process.env.APP_ORIGIN;
  if (!configured) return true; // Local/test: same-origin is still checked by CSRF middleware.
  return [configured, ...(process.env.APP_ORIGIN_ALIASES || '').split(',').filter(Boolean)]
    .map((value) => origin(value.trim())).includes(requestOrigin);
}

function serverConfig() {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT phải là số nguyên từ 1 đến 65535.');
  const host = process.env.HOST || '127.0.0.1';
  const publicOrigin = process.env.APP_ORIGIN
    ? origin(process.env.APP_ORIGIN)
    : `http://${host === '127.0.0.1' ? 'localhost' : host.includes(':') ? `[${host}]` : host}:${port}`;
  for (const alias of (process.env.APP_ORIGIN_ALIASES || '').split(',').filter(Boolean)) origin(alias.trim());
  if (process.env.NODE_ENV === 'production' && !publicOrigin.startsWith('https://'))
    throw new Error('Production yêu cầu APP_ORIGIN sử dụng HTTPS để cookie Secure hoạt động.');
  return { port, host, publicOrigin };
}

module.exports = { origin, allowedRequestOrigin, serverConfig };
