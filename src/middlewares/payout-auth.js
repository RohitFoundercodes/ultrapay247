const crypto = require('crypto');
const merchantRepository = require('../modules/merchant/repository');

function unauthorized(res) {
  return res.status(401).json({ error: 'Payout API authentication required' });
}

module.exports = async (req, res, next) => {
  const merchantCode = req.headers['x-merchant-code'];
   if (typeof merchantCode !== 'string') {
    return unauthorized(res);
  }

   try {
    const merchant = await merchantRepository.findByCodeAndPayoutApiKeyHash(
      merchantCode
    );
    if (!merchant || merchant.status !== 'active') return unauthorized(res);
    req.user = {
      id: merchant.id,
      role: 'merchant',
      merchantId: merchant.merchant_code,
      name: merchant.name,
      email: merchant.email,
      mobile: merchant.mobile,
      companyName: merchant.company_name,
      status: merchant.status,
      payoutEnabled: Boolean(merchant.payout_enabled)
    };
    return next();
  } catch (error) {
    return next(error);
  }
};
