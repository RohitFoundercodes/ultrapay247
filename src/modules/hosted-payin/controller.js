const service = require('./service');
const path = require('path');

exports.create = async (req, res, next) => {
  try {
    const requestContext = {
      protocol: req.protocol,
      host: req.get('host')
    };
    const result = req.publicUserPayin
      ? await service.createForPublicUser(
        req.user.id, req.user.payinMinAmount, req.body, requestContext
      )
      : await service.create(req.user.id, req.body, requestContext);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

exports.returnPage = (req, res) => {
  res.set({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  });
  res.type('html').send(
    '<!doctype html><html lang="en"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Payment complete</title><body><main>' +
    '<h1>Payment flow complete</h1>' +
    '<p>You may close this page. Payment status will be confirmed by the merchant.</p>' +
    '</main></body></html>'
  );
};

exports.testPage = (req, res) => {
  res.set({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  });
  res.sendFile(path.join(__dirname, 'test.html'));
};

exports.testMerchantDetails = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await service.getPublicMerchantDetails(req.params.merchantCode));
  } catch (error) {
    next(error);
  }
};
