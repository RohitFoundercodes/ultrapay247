const repository = require('./docs-repository');
const merchantService = require('../merchant/service');
const path = require('path');

exports.getHtmlDocs = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'docs.html'));
};

exports.getApiDocs = async (req, res, next) => {
  try {
    const { specification } = await repository.getSpecification();
    const { merchantCode, payoutApiKey } =
      await merchantService.getPayoutApiKey(req.user.merchantId);
    const configuredBaseUrl = process.env.PUBLIC_BASE_URL ||
      `${req.protocol}://${req.get('host')}`;
    const baseUrl = new URL(configuredBaseUrl).origin;
    const apis = specification.apis.map((api) => ({
      method: api.method,
      endpointUrl: new URL(api.endpointUrl, baseUrl).toString(),
      headers: {
        ...api.headers,
        'X-Merchant-Code': merchantCode,
        'X-Payout-Api-Key': payoutApiKey
      },
      description: api.description,
      requestPayload: api.requestPayload,
      response: api.response,
      errorMessages: api.errorMessages
    }));
    res.set('Cache-Control', 'no-store');
    res.json({
      apis,
      'Payout-Api-Key': payoutApiKey
    });
  } catch (error) {
    error.expose = true;
    next(error);
  }
};
