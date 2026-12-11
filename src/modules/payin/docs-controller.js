const repository = require('./docs-repository');
const path = require('path');

exports.getHtmlDocs = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'docs.html'));
};

exports.getApiDocs = async (req, res, next) => {
  try {
    const { specification } = await repository.getSpecification();
    const configuredBaseUrl = process.env.PUBLIC_BASE_URL ||
      `${req.protocol}://${req.get('host')}`;
    const baseUrl = new URL(configuredBaseUrl).origin;
    const apis = specification.apis.map((api) => ({
      method: api.method,
      endpointUrl: new URL(api.endpointUrl, baseUrl).toString(),
      headers: {
        ...api.headers,
        'X-Merchant-Id': req.user.merchantId
      },
      requestPayload: api.requestPayload,
      response: api.response,
      errorMessages: api.errorMessages
    }));
    res.set('Cache-Control', 'no-store');
    res.json({ apis });
  } catch (error) {
    next(error);
  }
};
