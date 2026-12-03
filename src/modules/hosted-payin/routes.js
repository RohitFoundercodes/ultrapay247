const router = require('express').Router();
const controller = require('./controller');
const merchantAuth = require('../../middlewares/merchant-auth');
const requirePayin = require('../../middlewares/require-payin');

router.use((req, res, next) => {
  if (req.headers.authorization) {
    return res.status(400).json({
      error: 'Use X-Merchant-Id and X-Merchant-Token headers for this endpoint'
    });
  }
  if (typeof req.headers['x-merchant-id'] !== 'string' ||
      typeof req.headers['x-merchant-token'] !== 'string') {
    return res.status(401).json({
      error: 'X-Merchant-Id and X-Merchant-Token headers are required'
    });
  }
  next();
});
router.use(merchantAuth);
router.use(requirePayin);
router.post('/', controller.create);

module.exports = router;
