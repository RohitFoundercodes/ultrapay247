const https = require('https');

const endpointBase = 'https://control.trustpay24.online/api/merchant/v1/';
const maximumResponseBytes = 1024 * 1024;
const timeoutMilliseconds = 15000;

function providerError(message, status = 502, gatewayResponse, retryAfter) {
  const error = new Error(message);
  error.status = status;
  if (gatewayResponse !== undefined) error.gatewayResponse = gatewayResponse;
  if (retryAfter !== undefined) error.retryAfter = retryAfter;
  return error;
}

function clientErrorStatus(providerStatus) {
  return providerStatus === 503 ||
    (providerStatus >= 400 && providerStatus < 500) ? providerStatus : 502;
}

function validRetryAfter(value) {
  if (typeof value !== 'string') return undefined;
  const retryAfter = value.trim();
  if (/^\d+$/.test(retryAfter)) return retryAfter;
  return !Number.isNaN(Date.parse(retryAfter)) ? retryAfter : undefined;
}

function credentialsFromEnvironment() {
  const apiKey = (process.env.TRUSTPAY24_API_KEY || '').trim();
  const apiSecret = (process.env.TRUSTPAY24_API_SECRET || '').trim();
  if (!apiKey || !apiSecret) {
    const error = new Error(
      'TrustPay24 credentials are not configured; set TRUSTPAY24_API_KEY and TRUSTPAY24_API_SECRET'
    );
    error.status = 503;
    throw error;
  }
  return { apiKey, apiSecret };
}

function submit(payload, flow) {
  const endpoint = new URL(`${endpointBase}${flow}s`);
  const credentials = credentialsFromEnvironment();
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const request = https.request(endpoint, {
      method: 'POST',
      headers: {
        'X-Api-Key': credentials.apiKey,
        'X-Api-Secret': credentials.apiSecret,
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
          console.error('[TrustPay24] response exceeded the size limit');
          request.destroy();
          reject(providerError('TrustPay24 returned an oversized response'));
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
            console.error(`[TrustPay24] ${flow} request returned HTTP ${providerStatus}`);
            reject(providerError(
              `TrustPay24 rejected the ${flow} request (HTTP ${providerStatus})`,
              clientErrorStatus(providerStatus),
              responseText.replace(/[\r\n\t]/g, ' ').slice(0, 1000) || null
            ));
            return;
          }
          console.error(`[TrustPay24] invalid ${flow} response (HTTP ${providerStatus})`);
          reject(providerError('TrustPay24 returned an invalid response'));
          return;
        }

        if (providerStatus < 200 || providerStatus >= 300) {
          const providerMessage = result && typeof result.title === 'string'
            ? result.title
            : result && typeof result.message === 'string'
              ? result.message
              : result && typeof result.error === 'string'
                ? result.error
                : responseText;
          const safeMessage = providerMessage.replace(/[\r\n\t]/g, ' ').slice(0, 200);
          const gatewayResponse = result && typeof result === 'object' && !Array.isArray(result)
            ? result
            : responseText.replace(/[\r\n\t]/g, ' ').slice(0, 1000) || null;
          const retryAfter = validRetryAfter(response.headers['retry-after']);
          console.error(`[TrustPay24] ${flow} request returned HTTP ${providerStatus}`);
          reject(providerError(
            `TrustPay24 rejected the ${flow} request (HTTP ${providerStatus})${safeMessage ? `: ${safeMessage}` : ''}`,
            clientErrorStatus(providerStatus),
            gatewayResponse,
            retryAfter
          ));
          return;
        }

        if (!result || typeof result !== 'object' || Array.isArray(result)) {
          console.error(`[TrustPay24] unexpected ${flow} response format (HTTP ${providerStatus})`);
          reject(providerError('TrustPay24 returned an invalid response'));
          return;
        }
        resolve(result);
      });
    });

    request.setTimeout(timeoutMilliseconds, () => {
      console.error('[TrustPay24] request timed out');
      request.destroy(providerError('TrustPay24 request timed out'));
    });
    request.on('error', (error) => {
      if (error.status) {
        reject(error);
        return;
      }
      console.error('[TrustPay24] connection failed:', error.code || 'unknown error');
      reject(providerError(`Unable to reach TrustPay24 (${error.code || 'network error'})`));
    });
    request.end(body);
  });
}

module.exports = (payload) => submit(payload, 'payin');
module.exports.createPayout = (payload) => submit(payload, 'payout');
