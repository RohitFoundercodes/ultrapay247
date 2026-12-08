const repository = require('./docs-repository');
const path = require('path');

exports.getHtmlDocs = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'docs.html'));
};

exports.getApiDocs = async (req, res, next) => {
  try {
    const { specification, updatedAt } = await repository.getSpecification();
    const configuredBaseUrl = process.env.PUBLIC_BASE_URL ||
      `${req.protocol}://${req.get('host')}`;
    const baseUrl = new URL(configuredBaseUrl).origin;
    const apis = specification.apis.map((api) => ({
      ...api,
      endpointUrl: new URL(api.endpointUrl, baseUrl).toString()
    }));
    res.set('Cache-Control', 'no-store');
    res.json({
      merchant: {
        id: req.user.id,
        merchantId: req.user.merchantId,
        name: req.user.name,
        companyName: req.user.companyName,
        payinEnabled: req.user.payinEnabled
      },
      apiStatus: {
        status: req.user.status,
        version: specification.version,
        lastUpdated: updatedAt
      },
      authentication: specification.authentication,
      apis
    });
  } catch (error) {
    next(error);
  }
};
