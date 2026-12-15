const service = require('./service');

exports.create = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.status(201).json(await service.create(req.body));
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    res.json(await service.getAll(req.query));
  } catch (error) {
    next(error);
  }
};

exports.getByCode = async (req, res, next) => {
  try {
    res.json(await service.getByCode(req.params.merchantId));
  } catch (error) {
    next(error);
  }
};

exports.loginAsMerchant = async (req, res, next) => {
  try {
    res.json(await service.loginAsMerchant(req.params.merchantId));
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    res.json(await service.updateByCode(req.params.merchantId, req.body));
  } catch (error) {
    next(error);
  }
};

exports.updateDetails = async (req, res, next) => {
  try {
    res.json(await service.updateDetails(req.params.merchantId, req.body));
  } catch (error) {
    next(error);
  }
};

exports.getPayinGatewayAssignment = async (req, res, next) => {
  try {
    res.json(await service.getPayinGatewayAssignment(req.params.merchantId));
  } catch (error) {
    next(error);
  }
};

exports.assignPayinGateway = async (req, res, next) => {
  try {
    res.json(await service.assignPayinGateway(
      req.params.merchantId,
      req.body,
      req.user.id
    ));
  } catch (error) {
    next(error);
  }
};

exports.getPayoutGatewayAssignment = async (req, res, next) => {
  try {
    res.json(await service.getPayoutGatewayAssignment(req.params.merchantId));
  } catch (error) {
    next(error);
  }
};

exports.assignPayoutGateway = async (req, res, next) => {
  try {
    res.json(await service.assignPayoutGateway(
      req.params.merchantId,
      req.body,
      req.user.id
    ));
  } catch (error) {
    next(error);
  }
};

exports.getPayinGatewayAssignmentLogs = async (req, res, next) => {
  try {
    res.json(await service.getPayinGatewayAssignmentLogs(
      req.params.merchantId,
      req.query
    ));
  } catch (error) {
    next(error);
  }
};

exports.getPayoutGatewayAssignmentLogs = async (req, res, next) => {
  try {
    res.json(await service.getPayoutGatewayAssignmentLogs(
      req.params.merchantId,
      req.query
    ));
  } catch (error) {
    next(error);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    res.json(await service.updateByCode(req.params.merchantId, { status: req.body.status }));
  } catch (error) {
    next(error);
  }
};

exports.resetToken = async (req, res, next) => {
  try {
    res.json(await service.resetToken(req.params.merchantId));
  } catch (error) {
    next(error);
  }
};

exports.resetPayoutApiKey = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await service.resetPayoutApiKey(req.params.merchantId));
  } catch (error) {
    next(error);
  }
};

exports.getPayoutApiKey = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await service.getPayoutApiKey(req.params.merchantId));
  } catch (error) {
    next(error);
  }
};

exports.getLedger = async (req, res, next) => {
  try {
    res.json({ entries: await service.getLedger(req.params.merchantId) });
  } catch (error) {
    next(error);
  }
};

exports.createLedgerEntry = async (req, res, next) => {
  try {
    res.status(201).json(await service.createLedgerEntry(req.params.merchantId, req.body));
  } catch (error) {
    next(error);
  }
};
