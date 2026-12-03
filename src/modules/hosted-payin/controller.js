const service = require('./service');

exports.create = async (req, res, next) => {
  try {
    const result = await service.create(req.user.id, req.body, {
      protocol: req.protocol,
      host: req.get('host')
    });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};
