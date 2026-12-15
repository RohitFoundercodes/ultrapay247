const router = require('express').Router();
const controller = require('./controller');

router.post('/', controller.create);
router.get('/', controller.getAll);
router.get('/:merchantId/payin-gateway/logs', controller.getPayinGatewayAssignmentLogs);
router.get('/:merchantId/payin-gateway', controller.getPayinGatewayAssignment);
router.patch('/:merchantId/payin-gateway', controller.assignPayinGateway);
router.get('/:merchantId/payout-gateway/logs', controller.getPayoutGatewayAssignmentLogs);
router.get('/:merchantId/payout-gateway', controller.getPayoutGatewayAssignment);
router.patch('/:merchantId/payout-gateway', controller.assignPayoutGateway);
router.get('/:merchantId/ledger', controller.getLedger);
router.post('/:merchantId/ledger', controller.createLedgerEntry);
router.post('/:merchantId/token/reset', controller.resetToken);
router.get('/:merchantId/payout-api-key', controller.getPayoutApiKey);
router.post('/:merchantId/payout-api-key/reset', controller.resetPayoutApiKey);
router.patch('/:merchantId/status', controller.updateStatus);
router.patch('/:merchantId/details', controller.updateDetails);
router.post('/:merchantId/login', controller.loginAsMerchant);
router.patch('/:merchantId', controller.update);
router.get('/:merchantId', controller.getByCode);

module.exports = router;
