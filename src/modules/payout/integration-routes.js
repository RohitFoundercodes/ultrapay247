const router = require('express').Router();
const controller = require('./controller');
const payoutAuth = require('../../middlewares/payout-auth');
const requirePayout = require('../../middlewares/require-payout');

router.post('/', payoutAuth, requirePayout, controller.create);

router.use((error, req, res, next) => {
  if (!Number.isInteger(error.status) || error.status >= 500) {
    console.error('[Payout integration API] Request failed:', {
      code: error.code || 'INTERNAL_ERROR',
      message: error.message
    });
  }
  next(error);
});

module.exports = router;
