const router = require('express').Router();
const controller = require('./controller');
const merchantAuth = require('../../middlewares/merchant-auth');
const publicMerchantAuth = require('../../middlewares/public-merchant-auth');
const requirePayin = require('../../middlewares/require-payin');

router.get('/return', controller.returnPage);
router.get('/test/:merchantCode/details', controller.testMerchantDetails);
router.get('/test/:merchantCode', controller.testPage);

router.use((req, res, next) => {
  if (req.headers.authorization) {
    return res.status(400).json({
      error: 'Authorization is not supported; use the X-Merchant-Id header'
    });
  }
  if (typeof req.headers['x-merchant-id'] !== 'string') {
    return res.status(401).json({
      error: 'X-Merchant-Id header is required'
    });
  }

  if (req.headers['x-merchant-token'] === undefined) {
    return publicMerchantAuth(req, res, next);
  }
  if (typeof req.headers['x-merchant-token'] !== 'string') {
    return res.status(401).json({
      error: 'X-Merchant-Token must be a single string value'
    });
  }
  merchantAuth(req, res, next);
});
router.use(requirePayin);
router.post('/', controller.create);

module.exports = router;
