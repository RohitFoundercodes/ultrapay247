const router = require('express').Router();
const controller = require('./controller');
const payoutAuth = require('../../middlewares/payout-auth');
const requirePayout = require('../../middlewares/require-payout');

router.post('/', payoutAuth, requirePayout, controller.create);

module.exports = router;
