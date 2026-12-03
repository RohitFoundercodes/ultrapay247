const merchantRepository = require('../modules/merchant/repository');

module.exports = async (req, res, next) => {
  const merchantCode = req.headers['x-merchant-id'];
  if (typeof merchantCode !== 'string' || !merchantCode.trim() ||
      merchantCode.trim().length > 40) {
    return res.status(401).json({ error: 'A valid X-Merchant-Id header is required' });
  }

  try {
    const merchant = await merchantRepository.findPublicPayinMerchantByCode(merchantCode.trim());
    if (!merchant || merchant.status !== 'active') {
      return res.status(401).json({ error: 'Merchant authentication required' });
    }

    req.user = {
      id: merchant.id,
      role: 'merchant',
      merchantId: merchant.merchant_code,
      status: merchant.status,
      payinEnabled: Boolean(merchant.payin_enabled),
      payinMinAmount: merchant.payin_min_amount
    };
    req.publicUserPayin = true;
    next();
  } catch (error) {
    next(error);
  }
};
