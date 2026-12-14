const service = require('./service');

exports.register = async(req,res,next)=>{
  try{res.json(await service.register(req.body));}
  catch(e){next(e);}
};

exports.login = async(req,res,next)=>{
  try{res.json(await service.login(req.body));}
  catch(e){next(e);}
};

exports.me = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json({ merchant: await service.getProfileById(req.user.id) });
  } catch (error) {
    next(error);
  }
};

exports.updateMe = async (req, res, next) => {
  try {
    res.json(await service.updateProfile(req.user.id, req.body));
  } catch (error) {
    next(error);
  }
};

exports.getWebhooks = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await service.getWebhooks(req.user.id));
  } catch (error) {
    next(error);
  }
};

exports.getWebhookUrl = async (req, res, next) => {
  try {
    res.json(await service.getWebhookUrl(req.user.id));
  } catch (error) {
    next(error);
  }
};

exports.updateWebhookUrl = async (req, res, next) => {
  try {
    res.json(await service.updateWebhookUrl(req.user.id, req.body));
  } catch (error) {
    next(error);
  }
};

exports.updateWebhookConfig = async (req, res, next) => {
  try {
    res.json(await service.updateWebhookConfig(req.user.id, req.body));
  } catch (error) {
    next(error);
  }
};

exports.getPayoutWebhookUrl = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await service.getPayoutWebhookUrl(req.user.id));
  } catch (error) {
    next(error);
  }
};

exports.updatePayoutWebhookConfig = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await service.updatePayoutWebhookConfig(req.user.id, req.body));
  } catch (error) {
    next(error);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    res.json(await service.changePassword(req.user.id, req.body));
  } catch (error) {
    next(error);
  }
};
