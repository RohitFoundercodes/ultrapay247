const repository = require('./docs-repository');

exports.getApiDocs = async (req, res, next) => {
  try {
    const specification = await repository.getSpecification();
    res.set('Cache-Control', 'no-store');
    res.json({
      merchant: {
        id: req.user.id,
        merchantId: req.user.merchantId,
        name: req.user.name,
        companyName: req.user.companyName,
        payinEnabled: req.user.payinEnabled
      },
      ...specification
    });
  } catch (error) {
    next(error);
  }
};
