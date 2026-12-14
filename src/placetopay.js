const crypto = require('crypto');

function getConfig() {
  const baseUrl = (process.env.PLACETOPAY_BASE_URL || 'https://checkout-test.placetopay.com').replace(/\/+$/, '');
  const login = process.env.PLACETOPAY_LOGIN;
  const secretKey = process.env.PLACETOPAY_SECRET_KEY;

  if (!login || !secretKey) {
    throw new Error('Faltan PLACETOPAY_LOGIN o PLACETOPAY_SECRET_KEY en las variables de entorno.');
  }

  return { baseUrl, login, secretKey };
}

function buildAuth({ login, secretKey }) {
  const seed = new Date().toISOString();
  const nonceBytes = crypto.randomBytes(16);
  const nonceBase64 = nonceBytes.toString('base64');

  const rawDigest = crypto
    .createHash('sha256')
    .update(Buffer.concat([nonceBytes, Buffer.from(seed, 'utf8'), Buffer.from(secretKey, 'utf8')]))
    .digest();

  const tranKey = rawDigest.toString('base64');

  return {
    login,
    tranKey,
    nonce: nonceBase64,
    seed,
  };
}

function sanitizePayloadForLog(payload) {
  const copy = JSON.parse(JSON.stringify(payload));
  if (copy.auth && copy.auth.tranKey) {
    copy.auth.tranKey = '***SANITIZED***';
  }
  return copy;
}

async function postToPlacetoPay(path, body) {
  const { baseUrl } = getConfig();
  const url = `${baseUrl}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  console.log('\n--- PETICIÓN PLACETOPAY ---');
  console.log('Endpoint:', `POST ${url}`);
  console.log('Headers:', headers);
  console.log('Body (tranKey sanitizado):', JSON.stringify(sanitizePayloadForLog(body), null, 2));

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const data = await response.json();

  console.log('HTTP Status:', response.status);
  console.log('Response:', JSON.stringify(data, null, 2));
  console.log('---------------------------\n');

  return { httpStatus: response.status, data };
}

async function createSession({ reference, description, amountTotal, currency = 'COP', returnUrl, ipAddress, userAgent, buyer }) {
  const { login, secretKey } = getConfig();
  const expiration = new Date(Date.now() + 20 * 60 * 1000).toISOString();

  const payload = {
    auth: buildAuth({ login, secretKey }),
    buyer: buyer || undefined,
    payment: {
      reference,
      description,
      amount: {
        currency,
        total: Number(amountTotal),
      },
    },
    expiration,
    returnUrl,
    ipAddress: ipAddress || '127.0.0.1',
    userAgent: userAgent || 'Mozilla/5.0',
    locale: 'es_CO',
  };

  return postToPlacetoPay('/api/session', payload);
}

async function querySession(requestId) {
  const { login, secretKey } = getConfig();

  const payload = {
    auth: buildAuth({ login, secretKey }),
  };

  return postToPlacetoPay(`/api/session/${encodeURIComponent(requestId)}`, payload);
}

module.exports = {
  buildAuth,
  createSession,
  querySession,
};