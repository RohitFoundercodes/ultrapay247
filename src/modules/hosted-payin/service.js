const crypto = require('crypto');
const gatewayService = require('../gateway/service');
const paymentService = require('../payment/service');
const merchantRepository = require('../merchant/repository');

const allowedFields = new Set([
  'amount',
  'customer',
  'returnUrl',
  'description'
]);

function invalid(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function requiredString(value, label, maximumLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximumLength) {
    invalid(`${label} is required and must be at most ${maximumLength} characters`);
  }
  return value.trim();
}

function optionalString(value, label, maximumLength) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || value.trim().length > maximumLength) {
    invalid(`${label} must be at most ${maximumLength} characters`);
  }
  return value.trim() || undefined;
}

function generatedId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

exports.create = async (merchantId, input, requestContext) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('A payin request object is required');
  }
  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) invalid(`Field ${field} is not supported`);
  }

  const returnUrl = requiredString(input.returnUrl, 'Return URL', 2048);

  if (!input.customer || typeof input.customer !== 'object' || Array.isArray(input.customer)) {
    invalid('Customer details are required');
  }
  for (const field of Object.keys(input.customer)) {
    if (!['name', 'phone', 'email'].includes(field)) {
      invalid(`Customer field ${field} is not supported`);
    }
  }
  const customer = {
    name: requiredString(input.customer.name, 'Customer name', 150),
    phone: requiredString(input.customer.phone, 'Customer phone', 20)
  };
  if (!/^(?:\+91)?[6-9][0-9]{9}$/.test(customer.phone)) {
    invalid('Customer phone must be a 10-digit Indian mobile number starting with 6-9, optionally prefixed with +91');
  }
  customer.email = optionalString(input.customer.email, 'Customer email', 150);
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    invalid('Customer email is invalid');
  }

  const gatewayAccount = await gatewayService.getMerchantTrustpayPayinAccount(merchantId);
  const orderId = generatedId('ORD');
  const reference = generatedId('PAY');

  const request = {
    reference,
    orderId,
    amount: input.amount,
    currency: 'INR',
    gatewayAccountId: gatewayAccount.id,
    method: gatewayAccount.method,
    payer: { name: customer.name, phone: customer.phone },
    customerEmail: customer.email,
    returnUrl,
    narration: reference,
    description: optionalString(input.description, 'Description', 255)
  };
  const payment = await paymentService.create(merchantId, request, requestContext);
  if (!payment.checkoutUrl) {
    invalid('TrustPay did not provide a hosted checkout URL', 502);
  }

  const checkout = payment.gatewayResponse && payment.gatewayResponse.checkout;
  return {
    payment: {
      reference: payment.reference,
      orderId: payment.order_id || orderId,
      paymentId: payment.payment_id || null,
      gatewayAccountId: gatewayAccount.id,
      method: gatewayAccount.method,
      amount: Number(payment.amount),
      currency: payment.currency,
      status: payment.status,
      paymentUrl: payment.checkoutUrl,
      expiresAt: checkout && checkout.expiresAt || null,
      customer
    }
  };
};

exports.createForPublicUser = async (merchantId, payinMinAmount, input, requestContext) => {
  if (input === undefined) input = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('A payin request object is required');
  }

  let amount = input.amount;
  if (amount === undefined) {
    amount = Number(payinMinAmount);
    if (payinMinAmount === null || payinMinAmount === undefined ||
        !Number.isFinite(amount) || amount <= 0 ||
        Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) {
      invalid('A positive merchant payin minimum amount must be configured when amount is omitted', 409);
    }
  }

  const defaultCustomer = {
    name: 'Guest Customer',
    phone: String(crypto.randomInt(6000000000, 10000000000))
  };
  let customer = defaultCustomer;
  if (input.customer !== undefined) {
    if (!input.customer || typeof input.customer !== 'object' ||
        Array.isArray(input.customer)) {
      invalid('Customer details must be an object');
    }
    customer = { ...defaultCustomer, ...input.customer };
  }

  const configuredBaseUrl = process.env.PUBLIC_BASE_URL ||
    `${requestContext.protocol}://${requestContext.host}`;
  let baseUrl;
  try {
    baseUrl = new URL(configuredBaseUrl);
  } catch (error) {
    invalid('PUBLIC_BASE_URL must be a valid HTTPS URL for public payins', 500);
  }
  if (baseUrl.protocol !== 'https:' || baseUrl.username || baseUrl.password) {
    invalid('PUBLIC_BASE_URL must be a valid HTTPS URL for public payins', 500);
  }

  return exports.create(merchantId, {
    ...input,
    amount,
    customer,
    returnUrl: input.returnUrl === undefined
      ? new URL('/api/user-payin/return', baseUrl.origin).toString()
      : input.returnUrl
  }, requestContext);
};

exports.getPublicMerchantDetails = async (merchantCode) => {
  if (typeof merchantCode !== 'string' || !merchantCode.trim() ||
      merchantCode.trim().length > 40) {
    invalid('Merchant code is invalid');
  }

  const merchant = await merchantRepository.findPublicPayinMerchantByCode(merchantCode.trim());
  if (!merchant || merchant.status !== 'active') {
    invalid('Merchant not found or inactive', 404);
  }
  if (!merchant.payin_enabled) {
    invalid('Payin is disabled for this merchant', 403);
  }

  const gatewayAccount = await gatewayService.getMerchantTrustpayPayinAccount(merchant.id);
  return {
    merchant: {
      code: merchant.merchant_code,
      name: merchant.company_name || merchant.merchant_code
    },
    payin: {
      currency: 'INR',
      method: gatewayAccount.method,
      minimumAmount: merchant.payin_min_amount === null
        ? null
        : Number(merchant.payin_min_amount),
      maximumAmount: merchant.payin_max_amount === null
        ? null
        : Number(merchant.payin_max_amount)
    }
  };
};
