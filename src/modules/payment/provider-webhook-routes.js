const express = require('express');
const controller = require('./controller');

const router = express.Router();

router.post(
  '/trustpay24',
  express.raw({ type: 'application/json', limit: '32kb' }),
  controller.trustpay24Webhook
);

module.exports = router;
