const service = require('./service');
const path = require('path');

exports.create = async (req, res, next) => {
  try {
    res.status(201).json(await service.create(req.user.id, req.body, {
      protocol: req.protocol,
      host: req.get('host')
    }));
  } catch (error) {
    next(error);
  }
};

exports.getCheckout = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await service.getCheckout(req.params.token));
  } catch (error) {
    next(error);
  }
};

exports.trustpay24Webhook = async (req, res, next) => {
  try {
    res.json(await service.handleTrustpay24Webhook(
      req.body,
      req.get('x-trustpay24-signature')
    ));
  } catch (error) {
    next(error);
  }
};

exports.checkoutPage = (req, res) => {
  res.set({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  });
  res.sendFile(path.join(__dirname, 'checkout.html'));
};

exports.getAll = async (req, res, next) => {
  try {
    res.json(await service.getAll(req.user.id));
  } catch (error) {
    next(error);
  }
};

exports.getOne = async (req, res, next) => {
  try {
    res.json(await service.getOne(req.user.id, req.params.id));
  } catch (error) {
    next(error);
  }
};

exports.getOneByOrderId = async (req, res, next) => {
  try {
    res.json(await service.getOneByOrderId(req.user.id, req.params.orderId));
  } catch (error) {
    next(error);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    res.json(await service.updateStatus(req.user.id, req.params.id, req.body.status));
  } catch (error) {
    next(error);
  }
};
