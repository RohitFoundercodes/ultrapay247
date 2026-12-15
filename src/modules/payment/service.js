const crypto = require('crypto');
const repo = require('./repository');
const gatewayService = require('../gateway/service');
const createTrustpay24Payin = require('../gateway/trustpay24');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');

const allowedStatuses = new Set(['pending', 'succeeded', 'failed', 'refunded']);
const checkoutTokenLifetimeSeconds = 86400;

function generateGatewayCustomer() {
  const identifier = crypto.randomBytes(8).toString('hex');
  const phone = `${crypto.randomInt(6, 10)}${String(
    crypto.randomInt(0, 1000000000)
  ).padStart(9, '0')}`;
  return {
    name: `Customer ${identifier}`,
    email: `payin-${identifier}@gmail.com`,
    phone
  };
}

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function normalizeTrustpay24Request(data, account, reference, description, currency) {
  if (currency !== 'INR') fail('TrustPay24 payins must use INR');

  if (typeof data.method !== 'string' || !data.method.trim() || data.method.trim().length > 40) {
    fail('Payment method is required for TrustPay24');
  }
  const method = data.method.trim().toUpperCase();
  if (!account.paymentMethods.some(value => String(value).toUpperCase() === method)) {
    fail('Payment method is not enabled for this gateway account');
  }

  if (!data.payer || typeof data.payer !== 'object' || Array.isArray(data.payer)) {
    fail('Payer details are required for TrustPay24');
  }
  const name = data.payer.name;
  const phone = data.payer.phone;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 150) {
    fail('Payer name is required and must be at most 150 characters');
  }
  if (typeof phone !== 'string' || !/^(?:\+91)?[6-9][0-9]{9}$/.test(phone.trim())) {
    fail('Payer phone must be a 10-digit Indian mobile number starting with 6-9, optionally prefixed with +91');
  }

  if (typeof data.returnUrl !== 'string' || !data.returnUrl.trim() ||
      data.returnUrl.trim().length > 2048) {
    fail('A valid HTTPS return URL is required for TrustPay24');
  }
  let returnUrl;
  try {
    returnUrl = new URL(data.returnUrl.trim());
  } catch (error) {
    fail('A valid HTTPS return URL is required for TrustPay24');
  }
  if (returnUrl.protocol !== 'https:' || returnUrl.username || returnUrl.password) {
    fail('A valid HTTPS return URL is required for TrustPay24');
  }

  const expiresInSec = data.expiresInSec === undefined ? 900 : Number(data.expiresInSec);
  if (!Number.isSafeInteger(expiresInSec) || expiresInSec < 1 || expiresInSec > 86400) {
    fail('expiresInSec must be an integer between 1 and 86400');
  }
  const narration = data.narration === undefined ? (description || reference) : data.narration;
  if (typeof narration !== 'string' || !narration.trim() || narration.trim().length > 255) {
    fail('Narration is required and must be at most 255 characters');
  }

  return {
    method,
    payer: { name: name.trim(), phone: phone.trim() },
    returnUrl: returnUrl.toString(),
    expiresInSec,
    narration: narration.trim()
  };
}

exports.create = async (merchantId, data, requestContext) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    fail('A payin request object is required');
  }

  const amount = Number(data.amount);
  if (!Number.isFinite(amount) || amount <= 0 ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) {
    fail('A valid positive amount with at most two decimal places is required');
  }
  if (typeof data.reference !== 'string' || !data.reference.trim() ||
      data.reference.trim().length > 100) {
    fail('Payment reference is required and must be at most 100 characters');
  }

  const optionalString = (value, label, maxLength) => {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || value.trim().length > maxLength) {
      fail(`${label} must be at most ${maxLength} characters`);
    }
    return value.trim() || null;
  };
  let gatewayAccountId = null;
  if (data.gatewayAccountId !== undefined && data.gatewayAccountId !== null) {
    const value = String(data.gatewayAccountId);
    if (!/^[1-9][0-9]*$/.test(value) || !Number.isSafeInteger(Number(value))) {
      fail('Gateway account ID is invalid');
    }
    gatewayAccountId = Number(value);
  }

  const gatewayAccount = gatewayAccountId
    ? await gatewayService.getPayinIntegrationAccount(gatewayAccountId)
    : await gatewayService.getNextMerchantPayinIntegrationAccount(merchantId);
  if (!gatewayAccountId && gatewayAccount) gatewayAccountId = gatewayAccount.id;
  if (data.currency !== undefined && typeof data.currency !== 'string') {
    fail('Currency must be a three-letter code');
  }
  const defaultCurrency = gatewayAccount && gatewayAccount.code === 'TRUSTPAY24' ? 'INR' : 'USD';
  const currency = (data.currency || defaultCurrency).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) fail('Currency must be a three-letter code');
  await repo.validateLimits(merchantId, amount, currency);

  const customerEmail = optionalString(data.customerEmail, 'Customer email', 150);
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    fail('Customer email is invalid');
  }

  const reference = data.reference.trim();
  const orderId = optionalString(data.orderId, 'Order ID', 100) || reference;
  const providerName = optionalString(data.providerName, 'Provider name', 100);
  const paymentId = optionalString(data.paymentId, 'Payment ID', 100);
  const description = optionalString(data.description, 'Description', 255);
  let providerResponse;
  let providerPaymentId = paymentId;
  let checkoutBaseUrl;
  let originalCustomer = null;
  let gatewayCustomer = null;

  if (gatewayAccount && gatewayAccount.code === 'TRUSTPAY24') {
    const request = normalizeTrustpay24Request(
      data, gatewayAccount, reference, description, currency
    );
    originalCustomer = request.payer;
    gatewayCustomer = generateGatewayCustomer();
    const configuredBaseUrl = process.env.PUBLIC_BASE_URL ||
      `${requestContext.protocol}://${requestContext.host}`;
    let parsedBaseUrl;
    try {
      parsedBaseUrl = new URL(configuredBaseUrl);
    } catch (error) {
      fail('PUBLIC_BASE_URL must be a valid HTTP or HTTPS URL', 500);
    }
    if (!['http:', 'https:'].includes(parsedBaseUrl.protocol) ||
        parsedBaseUrl.username || parsedBaseUrl.password) {
      fail('PUBLIC_BASE_URL must be a valid HTTP or HTTPS URL', 500);
    }
    checkoutBaseUrl = parsedBaseUrl.origin;
    providerResponse = await createTrustpay24Payin({
      reference,
      amount: Math.round(amount * 100) / 100,
      method: request.method,
      payer: gatewayCustomer,
      returnUrl: request.returnUrl,
      expiresInSec: request.expiresInSec,
      narration: request.narration
    });
    if (!providerPaymentId) {
      const remoteId = providerResponse.paymentId || providerResponse.id;
      if (typeof remoteId === 'string' || typeof remoteId === 'number') {
        providerPaymentId = String(remoteId);
      }
    }
  }

  try {
    const payment = await repo.create({
      merchantId,
      reference,
      orderId,
      gatewayAccountId,
      providerName,
      paymentId: providerPaymentId,
      amount: Math.round(amount * 100) / 100,
      currency,
      customerName: originalCustomer && originalCustomer.name,
      customerPhone: originalCustomer && originalCustomer.phone,
      customerEmail,
      gatewayCustomerName: gatewayCustomer && gatewayCustomer.name,
      gatewayCustomerEmail: gatewayCustomer && gatewayCustomer.email,
      gatewayCustomerPhone: gatewayCustomer && gatewayCustomer.phone,
      description,
      checkoutData: providerResponse
        ? { gatewayResponse: providerResponse, returnUrl: data.returnUrl.trim() }
        : null
    });
    if (!providerResponse) return payment;

    const expiresAt = Date.parse(
      providerResponse.checkout && providerResponse.checkout.expiresAt
    );
    const remainingSeconds = Number.isFinite(expiresAt)
      ? Math.ceil((expiresAt - Date.now()) / 1000)
      : checkoutTokenLifetimeSeconds;
    const tokenLifetime = Math.max(
      1,
      Math.min(checkoutTokenLifetimeSeconds, remainingSeconds)
    );
    const checkoutToken = jwt.sign({
      purpose: 'trustpay-checkout',
      paymentId: payment.id
    }, process.env.JWT_SECRET, { expiresIn: tokenLifetime });
    return {
      ...payment,
      gatewayResponse: providerResponse,
      checkoutUrl: `${checkoutBaseUrl}/checkout/${checkoutToken}`
    };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') fail('Payment reference already exists', 409);
    throw error;
  }
};

exports.getCheckout = async (token) => {
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error.name === 'TokenExpiredError') fail('Checkout link has expired', 410);
    fail('Checkout link is invalid', 404);
  }
  if (!claims || claims.purpose !== 'trustpay-checkout' ||
      !Number.isSafeInteger(claims.paymentId) || claims.paymentId < 1) {
    fail('Checkout link is invalid', 404);
  }

  const payment = await repo.getCheckoutById(claims.paymentId);
  if (!payment || !payment.checkout_data) fail('Checkout not found', 404);

  const checkoutData = typeof payment.checkout_data === 'string'
    ? JSON.parse(payment.checkout_data)
    : payment.checkout_data;
  const gatewayResponse = checkoutData && checkoutData.gatewayResponse;
  if (!gatewayResponse || typeof gatewayResponse !== 'object') {
    fail('Checkout details are unavailable', 500);
  }

  const providerPayment = gatewayResponse.payment || {};
  const upiString = typeof providerPayment.upiString === 'string' &&
    providerPayment.upiString.startsWith('upi://pay?')
    ? providerPayment.upiString
    : null;
  const providerAmount = Number(
    providerPayment.amount === undefined ? gatewayResponse.amount : providerPayment.amount
  );
  const amount = Number.isFinite(providerAmount) && providerAmount > 0
    ? providerAmount
    : Number(payment.amount);
  const checkoutUrlValue = gatewayResponse.checkout && gatewayResponse.checkout.url;
  let checkoutUrl = null;
  if (typeof checkoutUrlValue === 'string') {
    try {
      const parsedUrl = new URL(checkoutUrlValue);
      if (parsedUrl.protocol === 'https:' && !parsedUrl.username && !parsedUrl.password) {
        checkoutUrl = parsedUrl.toString();
      }
    } catch (error) {
      checkoutUrl = null;
    }
  }

  const expiresAt = providerPayment.expiresAt ||
    (gatewayResponse.checkout && gatewayResponse.checkout.expiresAt) || null;
  return {
    payment: {
      reference: payment.reference,
      orderId: payment.order_id,
      amount: Number(payment.amount),
      currency: payment.currency,
      status: payment.status,
      updatedAt: payment.updated_at
    },
    checkout: {
      amount,
      upiString,
      payeeName: providerPayment.payee && providerPayment.payee.name || null,
      payeeUpiId: providerPayment.payee && providerPayment.payee.upiId || null,
      paymentApp: providerPayment.payee && providerPayment.payee.paymentApp || null,
      remark: providerPayment.remark || gatewayResponse.txnCode || null,
      expiresAt,
      checkoutUrl
    },
    qrCode: upiString ? await QRCode.toDataURL(upiString, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 256
    }) : null,
    expired: Number.isFinite(Date.parse(expiresAt)) && Date.parse(expiresAt) <= Date.now(),
    amountMismatch: Math.round(amount * 100) !== Math.round(Number(payment.amount) * 100),
    returnUrl: typeof checkoutData.returnUrl === 'string' &&
      /^https:\/\//i.test(checkoutData.returnUrl)
      ? checkoutData.returnUrl
      : null
  };
};

exports.handleTrustpay24Webhook = async (rawBody, signature) => {
  if (!Buffer.isBuffer(rawBody)) fail('Webhook body must be JSON', 400);

  const secret = (process.env.TRUSTPAY24_WEBHOOK_SECRET || '').trim();
  if (!secret) fail('TrustPay24 webhook secret is not configured', 503);

  const signatureMatch = typeof signature === 'string'
    ? signature.match(/^(?:sha256=)?([a-f0-9]{64})$/i)
    : null;
  if (!signatureMatch) fail('Invalid webhook signature', 401);

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest();
  const suppliedSignature = Buffer.from(signatureMatch[1], 'hex');
  if (!crypto.timingSafeEqual(expectedSignature, suppliedSignature)) {
    fail('Invalid webhook signature', 401);
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch (error) {
    fail('Webhook body must be valid JSON', 400);
  }
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    fail('Webhook body must be a JSON object', 400);
  }

  const reference = event.reference;
  if (typeof reference !== 'string' || !reference.trim() || reference.trim().length > 100) {
    fail('A valid payment reference is required', 400);
  }
  const paymentIdValue = event.paymentId;
  if (paymentIdValue !== undefined && paymentIdValue !== null &&
      !['string', 'number'].includes(typeof paymentIdValue)) {
    fail('Payment ID must be a string or number', 400);
  }
  const paymentId = paymentIdValue === undefined || paymentIdValue === null
    ? null
    : String(paymentIdValue);
  if (paymentId && paymentId.length > 100) fail('Payment ID is invalid', 400);

  const providerStatus = event.status;
  if (typeof providerStatus !== 'string') fail('A payment status is required', 400);
  const statusMap = {
    pending: 'pending',
    processing: 'pending',
    created: 'pending',
    success: 'succeeded',
    succeeded: 'succeeded',
    paid: 'succeeded',
    completed: 'succeeded',
    failed: 'failed',
    declined: 'failed',
    cancelled: 'failed',
    canceled: 'failed',
    refunded: 'refunded'
  };
  const status = statusMap[providerStatus.trim().toLowerCase()];
  if (!status) fail('Unsupported payment status', 400);

  const payment = await repo.updateTrustpay24Status(
    reference.trim(),
    paymentId,
    status
  );
  if (!payment) fail('TrustPay24 payment was not found', 404);
  return { received: true, reference: reference.trim(), status: payment.status };
};

exports.getAll = (merchantId) => repo.getAll(merchantId);

exports.getOne = async (merchantId, id) => {
  const payment = await repo.getOne(merchantId, id);
  if (!payment) fail('Payment not found', 404);
  return payment;
};

exports.getOneByOrderId = async (merchantId, orderId) => {
  if (typeof orderId !== 'string' || !orderId.trim() || orderId.trim().length > 100) {
    fail('A valid order ID is required');
  }
  const payment = await repo.getOneByOrderId(merchantId, orderId.trim());
  if (!payment) fail('Payment not found', 404);
  return payment;
};

exports.updateStatus = async (merchantId, id, status) => {
  if (!allowedStatuses.has(status)) fail('Invalid payment status');
  const payment = await repo.updateStatus(merchantId, id, status);
  if (!payment) fail('Payment not found', 404);
  return payment;
};
