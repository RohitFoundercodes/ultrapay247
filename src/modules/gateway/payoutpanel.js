const https = require('https');

const endpoint = new URL('https://root.payoutpanel.com/api/payout/create');
const maximumResponseBytes = 1024 * 1024;
const timeoutMilliseconds = 15000;

function providerError(message, status = 502, gatewayResponse, retryAfter, providerMessage) {
  const error = new Error(message);
  error.status = status;
  error.isGatewayError = true;
  if (gatewayResponse !== undefined) error.gatewayResponse = gatewayResponse;
  if (retryAfter !== undefined) error.retryAfter = retryAfter;
  if (providerMessage !== undefined) error.providerMessage = providerMessage;
  return error;
}

function credentialsFromEnvironment() {
  const apiKey = (process.env.PAYOUTPANEL_API_KEY || '').trim();
  const secretKey = (process.env.PAYOUTPANEL_SECRET_KEY || '').trim();
  if (!apiKey || !secretKey) {
    throw providerError(
      'PayoutPanel credentials are not configured; set PAYOUTPANEL_API_KEY and PAYOUTPANEL_SECRET_KEY',
      503
    );
  }
  return { apiKey, secretKey };
}

function clientErrorStatus(providerStatus) {
  return providerStatus === 503 ||
    (providerStatus >= 400 && providerStatus < 500) ? providerStatus : 502;
}

function providerMessageFrom(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  for (const key of ['message', 'error', 'detail', 'title', 'description']) {
    const message = value[key];
    if (typeof message === 'string' && message.trim()) {
      return message.replace(/[\r\n\t]/g, ' ').slice(0, 200);
    }
  }
  return null;
}

function sanitizeResponse(value, sensitiveValues) {
  if (typeof value === 'string') {
    return sensitiveValues.reduce(
      (sanitized, sensitive) => sanitized.split(sensitive).join('[REDACTED]'),
      value
    );
  }
  if (Array.isArray(value)) return value.map(entry => sanitizeResponse(entry, sensitiveValues));
  if (!value || typeof value !== 'object') return value;

  const sanitized = {};
  for (const [key, entry] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase();
    if (normalizedKey === 'api_key' || normalizedKey === 'secret_key') continue;
    if (normalizedKey === 'account_number' || normalizedKey === 'accountnumber') {
      sanitized[key] = typeof entry === 'string' && entry.length > 4
        ? `****${entry.slice(-4)}`
        : '****';
    } else {
      sanitized[key] = sanitizeResponse(entry, sensitiveValues);
    }
  }
  return sanitized;
}

function submit(payload) {
  const credentials = credentialsFromEnvironment();
  const sensitiveValues = [credentials.apiKey, credentials.secretKey, payload.account_number]
    .filter(value => typeof value === 'string' && value);
  const body = JSON.stringify({
    api_key: credentials.apiKey,
    secret_key: credentials.secretKey,
    ...payload
  });

  return new Promise((resolve, reject) => {
    const request = https.request(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (response) => {
      const chunks = [];
      let responseBytes = 0;

      response.on('data', (chunk) => {
        responseBytes += chunk.length;
        if (responseBytes > maximumResponseBytes) {
          console.error('[PayoutPanel] response exceeded the size limit');
          request.destroy();
          reject(providerError('PayoutPanel returned an oversized response'));
          return;
        }
        chunks.push(chunk);
      });

      response.on('end', () => {
        const providerStatus = response.statusCode || 502;
        const responseText = Buffer.concat(chunks).toString('utf8');
        let result;
        try {
          result = responseBytes ? JSON.parse(responseText) : {};
        } catch (error) {
          if (providerStatus < 200 || providerStatus >= 300) {
            console.error(`[PayoutPanel] payout request returned HTTP ${providerStatus}`);
            reject(providerError(
              `PayoutPanel rejected the payout request (HTTP ${providerStatus})`,
              clientErrorStatus(providerStatus),
              sanitizeResponse(responseText, sensitiveValues)
            ));
            return;
          }
          console.error(`[PayoutPanel] invalid response (HTTP ${providerStatus})`);
          reject(providerError('PayoutPanel returned an invalid response'));
          return;
        }

        if (providerStatus < 200 || providerStatus >= 300) {
          const retryAfterValue = response.headers['retry-after'];
          const retryAfter = typeof retryAfterValue === 'string' &&
            (/^\d+$/.test(retryAfterValue.trim()) ||
              !Number.isNaN(Date.parse(retryAfterValue)))
            ? retryAfterValue.trim()
            : undefined;
          console.error(`[PayoutPanel] payout request returned HTTP ${providerStatus}`);
          reject(providerError(
            `PayoutPanel rejected the payout request (HTTP ${providerStatus})`,
            clientErrorStatus(providerStatus),
            sanitizeResponse(result, sensitiveValues),
            retryAfter,
            providerMessageFrom(sanitizeResponse(result, sensitiveValues))
          ));
          return;
        }

        if (!result || typeof result !== 'object' || Array.isArray(result)) {
          console.error(`[PayoutPanel] unexpected response format (HTTP ${providerStatus})`);
          reject(providerError('PayoutPanel returned an invalid response'));
          return;
        }
        resolve(sanitizeResponse(result, sensitiveValues));
      });
    });

    request.setTimeout(timeoutMilliseconds, () => {
      console.error('[PayoutPanel] request timed out');
      request.destroy(providerError('PayoutPanel request timed out'));
    });
    request.on('error', (error) => {
      if (error.status) {
        reject(error);
        return;
      }
      console.error('[PayoutPanel] connection failed:', error.code || 'unknown error');
      reject(providerError(`Unable to reach PayoutPanel (${error.code || 'network error'})`));
    });
    request.end(body);
  });
}

module.exports = submit;
