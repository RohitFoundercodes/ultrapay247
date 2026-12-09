const router = require('express').Router();
const controller = require('./controller');
const payoutAuth = require('../../middlewares/payout-auth');
const requirePayout = require('../../middlewares/require-payout');

router.post('/', payoutAuth, requirePayout, controller.createIntegration);

router.use((error, req, res, next) => {
  if (error.isGatewayError) {
    if (error.retryAfter !== undefined) {
      res.setHeader('Retry-After', error.retryAfter);
    }
    const status = Number.isInteger(error.status) ? error.status : 502;
    return res.status(status).json({
      error: status === 503
        ? 'Payout service is temporarily unavailable'
        : 'Payout request could not be processed'
    });
  }
  if (!Number.isInteger(error.status) || error.status >= 500) {
    console.error('[Payout request API] Request failed:', {
      code: error.code || 'INTERNAL_ERROR',
      message: error.message
    });
  }
  next(error);
});

module.exports = router;
