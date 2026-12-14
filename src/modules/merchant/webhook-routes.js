const router = require('express').Router();
const controller = require('../user/controller');
const merchantAuth = require('../../middlewares/merchant-auth');
const requireMerchantJwt = require('../../middlewares/require-merchant-jwt');

router.patch('/webhook', requireMerchantJwt, merchantAuth, controller.updateWebhookConfig);
router.patch(
  '/payout-webhook',
  requireMerchantJwt,
  merchantAuth,
  controller.updatePayoutWebhookConfig
);

module.exports = router;
