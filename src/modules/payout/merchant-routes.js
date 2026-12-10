const router = require('express').Router();
const controller = require('./controller');
const docsController = require('./docs-controller');
const merchantAuth = require('../../middlewares/merchant-auth');
const requirePayout = require('../../middlewares/require-payout');

router.get('/docs/page', docsController.getHtmlDocs);
router.get('/docs', merchantAuth, docsController.getApiDocs);
router.use(merchantAuth, requirePayout);
router.post('/', controller.create);
router.get('/', controller.listMerchant);
router.get('/:id', controller.getMerchantById);

module.exports = router;
