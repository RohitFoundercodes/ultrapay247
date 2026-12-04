const service = require('./service');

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
