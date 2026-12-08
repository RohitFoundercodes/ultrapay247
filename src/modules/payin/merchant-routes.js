const router = require('express').Router();
const controller = require('../payment/controller');
const payinController = require('./controller');
const docsController = require('./docs-controller');
const merchantAuth = require('../../middlewares/merchant-auth');
const requirePayin = require('../../middlewares/require-payin');

router.use(merchantAuth);
router.get('/docs', docsController.getApiDocs);
router.get('/docs/page', (req, res) => {
  res.status(404).json({ error: 'HTML documentation is unavailable. Use GET /api/payin/docs for JSON documentation.' });
});
router.post('/request', requirePayin, controller.create);
router.get('/request', payinController.listMerchant);
router.get('/request/:id', controller.getOne);

module.exports = router;
