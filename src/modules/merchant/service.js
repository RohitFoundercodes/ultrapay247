const crypto = require('crypto');
const repository = require('./repository');
const { hash } = require('../../utils/hash');
const { encrypt, decrypt } = require('../../utils/encryption');
const { generate } = require('../../utils/jwt');
const { toKolkataIso } = require('../../utils/time');
const gatewayService = require('../gateway/service');
const merchantPanelUrl = process.env.MERCHANT_PANEL_URL || 'https://ultrapay247merchant.vercel.app';
const merchantPayinUrlBase = (process.env.MERCHANT_PAYIN_URL || '').replace(/\/+$/, '');

function invalid(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

function requiredString(data, key, label, maxLength) {
  const value = data[key];
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    invalid(`${label} is required and must be at most ${maxLength} characters`);
  }
  return value.trim();
}

function optionalString(data, key, label, maxLength) {
  const value = data[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') invalid(`${label} must be a string`);
  const normalized = value.trim();
  if (!normalized) return null;
  if (normalized.length > maxLength) invalid(`${label} must be at most ${maxLength} characters`);
  return normalized;
}

function percentage(value, label) {
  const amount = value === undefined ? 0 : Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100) {
    invalid(`${label} must be a number between 0 and 100`);
  }
  return Number(amount.toFixed(2));
}

function money(value, label, defaultValue = 0) {
  const amount = value === undefined ? defaultValue : Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 9999999999.99 ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) {
    invalid(`${label} must be a non-negative amount with at most two decimal places`);
  }
  return Math.round(amount * 100) / 100;
}

function transactionLimit(value, label) {
  if (value === undefined || value === null) return null;
  if ((typeof value !== 'number' && typeof value !== 'string') ||
      (typeof value === 'string' && !/^\d+(?:\.\d{1,2})?$/.test(value.trim()))) {
    invalid(`${label} must be a positive amount with at most two decimal places`);
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99 ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) {
    invalid(`${label} must be a positive amount with at most two decimal places`);
  }
  return Math.round(amount * 100) / 100;
}

function validateLimitRanges(limits) {
  for (const direction of ['payin', 'payout']) {
    const minimum = limits[`${direction}MinAmount`];
    const maximum = limits[`${direction}MaxAmount`];
    if (minimum !== null && minimum !== undefined &&
        maximum !== null && maximum !== undefined &&
        Number(minimum) > Number(maximum)) {
      invalid(`${direction}MinAmount cannot exceed ${direction}MaxAmount`);
    }
  }
}

function nullableAmount(value) {
  return value === null || value === undefined ? null : Number(value);
}

function gatewayIds(value, field) {
  const entries = Array.isArray(value) ? value : [value];
  if (entries.length > 20) invalid(`${field} cannot contain more than 20 gateway IDs`);
  const ids = entries.map((entry) => {
    if ((typeof entry !== 'number' && typeof entry !== 'string') ||
        !/^[1-9][0-9]*$/.test(String(entry)) ||
        !Number.isSafeInteger(Number(entry))) {
      invalid(`${field} must contain positive integer gateway IDs`);
    }
    return Number(entry);
  });
  if (new Set(ids).size !== ids.length) invalid(`${field} must not contain duplicate gateway IDs`);
  return ids;
}

function presentGatewayIds(value) {
  if (value === null || value === undefined || value === '') return [];
  return String(value).split(',').map(Number).filter(Number.isSafeInteger);
}

function optionalBoolean(value, label, defaultValue) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'boolean') invalid(`${label} must be true or false`);
  return value;
}

function generatePayoutApiKey() {
  const payoutApiKey = `up_payout_live_${crypto.randomBytes(32).toString('hex')}`;
  return {
    payoutApiKey,
    hash: crypto.createHash('sha256').update(payoutApiKey).digest('hex'),
    last4: payoutApiKey.slice(-4),
    encrypted: encrypt(payoutApiKey)
  };
}

function webhookUrl(value) {
  if (value === undefined || value === null ||
      (typeof value === 'string' && !value.trim())) return null;
  if (typeof value !== 'string' || value.trim().length > 2048) {
    invalid('Webhook URL must be a valid HTTP or HTTPS URL with at most 2048 characters');
  }

  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    invalid('Webhook URL must be a valid HTTP or HTTPS URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname ||
      parsed.username || parsed.password) {
    invalid('Webhook URL must be a valid HTTP or HTTPS URL without embedded credentials');
  }
  const normalized = parsed.toString();
  if (normalized.length > 2048) {
    invalid('Webhook URL must be a valid HTTP or HTTPS URL with at most 2048 characters');
  }
  return normalized;
}

function queryString(query, key) {
  const value = query[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') invalid(`${key} must be a string`);
  return value;
}

function paginationNumber(value, label, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  if (!/^[0-9]+$/.test(value)) invalid(`${label} must be a positive integer`);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > maximum) {
    invalid(`${label} must be between 1 and ${maximum}`);
  }
  return number;
}

function listOptions(query) {
  if (!query || typeof query !== 'object' || Array.isArray(query)) {
    invalid('Merchant list filters must be query parameters');
  }

  const page = paginationNumber(queryString(query, 'page'), 'Page', 1, Number.MAX_SAFE_INTEGER);
  const limit = paginationNumber(queryString(query, 'limit'), 'Limit', 20, 100);
  if (!Number.isSafeInteger((page - 1) * limit)) invalid('Page is too large');

  const searchValue = queryString(query, 'search');
  const search = searchValue === undefined ? undefined : searchValue.trim();
  if (search && search.length > 100) invalid('Search must be at most 100 characters');

  const status = queryString(query, 'status');
  if (status !== undefined && !['active', 'inactive', 'suspended'].includes(status)) {
    invalid('Status must be active, inactive, or suspended');
  }

  function filterBoolean(key) {
    const value = queryString(query, key);
    if (value === undefined) return undefined;
    if (value !== 'true' && value !== 'false') invalid(`${key} must be true or false`);
    return value === 'true';
  }

  return {
    page,
    limit,
    offset: (page - 1) * limit,
    search: search || undefined,
    status,
    payinEnabled: filterBoolean('payinEnabled'),
    payoutEnabled: filterBoolean('payoutEnabled')
  };
}

function present(row) {
  return {
    id: row.id,
    merchantId: row.merchant_code,
    name: row.name,
    password: row.password,
    mobile: row.mobile,
    email: row.email,
    companyName: row.company_name,
    status: row.status,
    payinEnabled: Boolean(row.payin_enabled),
    payoutEnabled: Boolean(row.payout_enabled),
    payinGatewayAccountId: row.payin_gateway_account_id === null ||
      row.payin_gateway_account_id === undefined
      ? null
      : Number(row.payin_gateway_account_id),
    payoutGatewayAccountId: row.payout_gateway_account_id === null ||
      row.payout_gateway_account_id === undefined
      ? null
      : Number(row.payout_gateway_account_id),
    payinGatewayAccountIds: presentGatewayIds(row.payin_gateway_account_ids),
    payoutGatewayAccountIds: presentGatewayIds(row.payout_gateway_account_ids),
    payinCommission: Number(row.payin_commission),
    payoutCommission: Number(row.payout_commission),
    payinDailyLimit: nullableAmount(row.payin_daily_limit),
    payinMinAmount: nullableAmount(row.payin_min_amount),
    payinMaxAmount: nullableAmount(row.payin_max_amount),
    payoutDailyLimit: nullableAmount(row.payout_daily_limit),
    payoutMinAmount: nullableAmount(row.payout_min_amount),
    payoutMaxAmount: nullableAmount(row.payout_max_amount),
    directFundCommissionEnabled: Boolean(row.direct_fund_commission_enabled),
    directFundCommissionPercent: Number(row.direct_fund_commission_percent || 0),
    merchantTokenMasked: row.merchant_token_last4
      ? `up_live_********${row.merchant_token_last4}`
      : null,
    walletBalance: Number(row.wallet_balance || 0),
    totalCommission: Number(row.total_commission || 0),
    ...(row.total_credit === undefined ? {} : {
      openingBalance: Number(row.opening_balance || 0),
      totalCredit: Number(row.total_credit || 0),
      totalDebit: Number(row.total_debit || 0)
    }),
    createdAt: toKolkataIso(row.created_at),
    updatedAt: toKolkataIso(row.updated_at),
    detailsCreatedAt: toKolkataIso(row.details_created_at),
    detailsUpdatedAt: toKolkataIso(row.details_updated_at)
  };
}

function presentFullProfile(row, includeApiCredentials = false) {
  const profile = {
    ...present(row),
    payinHistory: Boolean(row.payin_history),
    payoutHistory: Boolean(row.payout_history),
    panelUrl: merchantPanelUrl,
    payinUrl: merchantPayinUrlBase
      ? `${merchantPayinUrlBase}/${encodeURIComponent(row.merchant_code)}`
      : null,
    bankName: row.bank_name || null,
    ifsc: row.ifsc || null,
    accountNumber: row.account_number_encrypted
      ? decrypt(row.account_number_encrypted)
      : null,
    aadhaarCard: row.aadhaar_encrypted ? decrypt(row.aadhaar_encrypted) : null,
    panCard: row.pan_encrypted ? decrypt(row.pan_encrypted) : null,
    gstin: row.gstin || null
  };
  if (includeApiCredentials) {
    delete profile.merchantTokenMasked;
    profile.merchantToken = row.merchant_token_encrypted
      ? decrypt(row.merchant_token_encrypted)
      : null;
    profile.payoutApiKey = row.payout_api_key_encrypted
      ? decrypt(row.payout_api_key_encrypted)
      : null;
    profile.webhookUrl = row.webhook_url || null;
    profile.webhookEnabled = Boolean(row.webhook_enabled);
    profile.webhookSigningSecret = row.webhook_signing_secret_encrypted
      ? decrypt(row.webhook_signing_secret_encrypted)
      : null;
    profile.payoutWebhookUrl = row.payout_webhook_url || null;
    profile.payoutWebhookEnabled = Boolean(row.payout_webhook_enabled);
    profile.payoutWebhookSigningSecret = row.payout_webhook_signing_secret_encrypted
      ? decrypt(row.payout_webhook_signing_secret_encrypted)
      : null;
  }
  return profile;
}

const merchantUpdateFields = new Set([
  'name', 'mobile', 'email', 'companyName', 'bankName', 'ifsc',
  'accountNumber', 'aadhaarCard', 'panCard', 'gstin', 'status',
  'payinEnabled', 'payoutEnabled', 'payinCommission', 'payoutCommission',
  'payinDailyLimit', 'payinMinAmount', 'payinMaxAmount',
  'payoutDailyLimit', 'payoutMinAmount', 'payoutMaxAmount',
  'directFundCommissionEnabled', 'directFundCommissionPercent'
]);
const merchantDetailUpdateFields = new Set([
  'mobile', 'companyName', 'bankName', 'ifsc',
  'accountNumber', 'aadhaarCard', 'panCard', 'gstin'
]);

function normalizeUpdate(input, allowedFields = merchantUpdateFields) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('A merchant update object is required');
  }

  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) invalid(`Field ${field} cannot be updated`);
  }
  if (!Object.keys(input).length) invalid('At least one field must be provided');

  const merchantUpdates = {};
  const detailUpdates = {};
  if (input.name !== undefined) merchantUpdates.name = requiredString(input, 'name', 'Name', 100);
  if (input.email !== undefined) {
    const email = requiredString(input, 'email', 'Email', 150).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid('Email address is invalid');
    merchantUpdates.email = email;
  }
  if (input.status !== undefined) {
    if (!['active', 'inactive', 'suspended'].includes(input.status)) {
      invalid('Status must be active, inactive, or suspended');
    }
    merchantUpdates.status = input.status;
  }
  if (input.mobile !== undefined) {
    const mobile = requiredString(input, 'mobile', 'Mobile', 20).replace(/[\s()-]/g, '');
    if (!/^\+?[0-9]{7,15}$/.test(mobile)) invalid('Mobile number is invalid');
    detailUpdates.mobile = mobile;
  }
  if (input.companyName !== undefined) {
    detailUpdates.companyName = optionalString(input, 'companyName', 'Company name', 150);
  }
  if (input.bankName !== undefined) {
    detailUpdates.bankName = optionalString(input, 'bankName', 'Bank name', 120);
  }
  if (input.ifsc !== undefined) {
    const ifsc = optionalString(input, 'ifsc', 'IFSC', 11);
    const normalizedIfsc = ifsc ? ifsc.toUpperCase() : null;
    if (normalizedIfsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(normalizedIfsc)) {
      invalid('IFSC code is invalid');
    }
    detailUpdates.ifsc = normalizedIfsc;
  }
  if (input.accountNumber !== undefined) {
    const accountNumber = optionalString(input, 'accountNumber', 'Account number', 20);
    if (accountNumber && !/^[0-9]{6,20}$/.test(accountNumber)) {
      invalid('Account number is invalid');
    }
    detailUpdates.accountNumberEncrypted = accountNumber ? encrypt(accountNumber) : null;
  }
  if (input.aadhaarCard !== undefined) {
    const value = optionalString(input, 'aadhaarCard', 'Aadhaar number', 20);
    const aadhaar = value ? value.replace(/\s|-/g, '') : null;
    if (aadhaar && !/^[0-9]{12}$/.test(aadhaar)) {
      invalid('Aadhaar number must contain 12 digits');
    }
    detailUpdates.aadhaarEncrypted = aadhaar ? encrypt(aadhaar) : null;
  }
  if (input.panCard !== undefined) {
    const value = optionalString(input, 'panCard', 'PAN number', 10);
    const pan = value ? value.toUpperCase() : null;
    if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) invalid('PAN number is invalid');
    detailUpdates.panEncrypted = pan ? encrypt(pan) : null;
  }
  if (input.gstin !== undefined) {
    if (input.gstin !== null && typeof input.gstin !== 'string') invalid('GSTIN must be a string');
    const gstin = typeof input.gstin === 'string' ? input.gstin.trim().toUpperCase() : '';
    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) invalid('GSTIN is invalid');
    detailUpdates.gstin = gstin || null;
  }
  if (input.payinEnabled !== undefined) {
    detailUpdates.payinEnabled = optionalBoolean(input.payinEnabled, 'Payin enabled');
  }
  if (input.payoutEnabled !== undefined) {
    detailUpdates.payoutEnabled = optionalBoolean(input.payoutEnabled, 'Payout enabled');
  }
  if (input.payinCommission !== undefined) {
    detailUpdates.payinCommission = percentage(input.payinCommission, 'Payin commission');
  }
  if (input.payoutCommission !== undefined) {
    detailUpdates.payoutCommission = percentage(input.payoutCommission, 'Payout commission');
  }
  for (const direction of ['payin', 'payout']) {
    for (const limitType of ['DailyLimit', 'MinAmount', 'MaxAmount']) {
      const field = `${direction}${limitType}`;
      if (input[field] !== undefined) {
        detailUpdates[field] = transactionLimit(input[field], field);
      }
    }
  }
  if (input.directFundCommissionEnabled !== undefined) {
    detailUpdates.directFundCommissionEnabled = optionalBoolean(
      input.directFundCommissionEnabled,
      'Direct fund commission enabled'
    );
  }
  if (input.directFundCommissionPercent !== undefined) {
    detailUpdates.directFundCommissionPercent = percentage(
      input.directFundCommissionPercent,
      'Direct fund commission percent'
    );
  }

  return { merchantUpdates, detailUpdates };
}

exports.create = async (input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('A merchant details object is required');
  }

  const name = requiredString(input, 'name', 'Name', 100);
  const mobile = requiredString(input, 'mobile', 'Mobile', 20).replace(/[\s()-]/g, '');
  const email = requiredString(input, 'email', 'Email', 150).toLowerCase();
  const companyName = optionalString(input, 'companyName', 'Company name', 150);
  const bankName = optionalString(input, 'bankName', 'Bank name', 120);
  const ifscValue = optionalString(input, 'ifsc', 'IFSC', 11);
  const ifsc = ifscValue ? ifscValue.toUpperCase() : null;
  const accountNumber = optionalString(input, 'accountNumber', 'Account number', 20);
  const aadhaarValue = optionalString(input, 'aadhaarCard', 'Aadhaar number', 20);
  const aadhaarCard = aadhaarValue ? aadhaarValue.replace(/\s|-/g, '') : null;
  const panValue = optionalString(input, 'panCard', 'PAN number', 10);
  const panCard = panValue ? panValue.toUpperCase() : null;
  if (input.gstin !== undefined && input.gstin !== null && typeof input.gstin !== 'string') {
    invalid('GSTIN must be a string');
  }
  const gstin = typeof input.gstin === 'string' && input.gstin.trim()
    ? input.gstin.trim().toUpperCase()
    : null;
  const status = input.status === undefined ? 'active' : input.status;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid('Email address is invalid');
  if (!/^\+?[0-9]{7,15}$/.test(mobile)) invalid('Mobile number is invalid');
  if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) invalid('IFSC code is invalid');
  if (accountNumber && !/^[0-9]{6,20}$/.test(accountNumber)) {
    invalid('Account number is invalid');
  }
  if (aadhaarCard && !/^[0-9]{12}$/.test(aadhaarCard)) {
    invalid('Aadhaar number must contain 12 digits');
  }
  if (panCard && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panCard)) {
    invalid('PAN number is invalid');
  }
  if (gstin && (gstin.length > 15 || !/^[0-9A-Z]{15}$/.test(gstin))) invalid('GSTIN is invalid');
  if (!['active', 'inactive', 'suspended'].includes(status)) {
    invalid('Status must be active, inactive, or suspended');
  }

  const payinEnabled = optionalBoolean(input.payinEnabled, 'Payin enabled', true);
  const payoutEnabled = optionalBoolean(input.payoutEnabled, 'Payout enabled', true);
  const directFundCommissionEnabled = optionalBoolean(
    input.directFundCommissionEnabled,
    'Direct fund commission enabled',
    false
  );
  const payinCommission = percentage(input.payinCommission, 'Payin commission');
  const payoutCommission = percentage(input.payoutCommission, 'Payout commission');
  const directFundCommissionPercent = percentage(
    input.directFundCommissionPercent,
    'Direct fund commission percent'
  );
  const payinDailyLimit = transactionLimit(input.payinDailyLimit, 'Payin daily limit');
  const payinMinAmount = transactionLimit(input.payinMinAmount, 'Payin minimum amount');
  const payinMaxAmount = transactionLimit(input.payinMaxAmount, 'Payin maximum amount');
  const payoutDailyLimit = transactionLimit(input.payoutDailyLimit, 'Payout daily limit');
  const payoutMinAmount = transactionLimit(input.payoutMinAmount, 'Payout minimum amount');
  const payoutMaxAmount = transactionLimit(input.payoutMaxAmount, 'Payout maximum amount');
  validateLimitRanges({ payinMinAmount, payinMaxAmount, payoutMinAmount, payoutMaxAmount });

  let temporaryPassword;
  let merchantPassword;
  if (input.password === undefined) {
    temporaryPassword = crypto.randomBytes(24).toString('base64url');
    merchantPassword = temporaryPassword;
  } else {
    if (typeof input.password !== 'string' || input.password.length < 12 ||
        Buffer.byteLength(input.password, 'utf8') > 72) {
      invalid('Password must be at least 12 characters and at most 72 UTF-8 bytes');
    }
    merchantPassword = input.password;
  }

  const merchantCode = `MRC_${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
  const merchantToken = `up_live_${crypto.randomBytes(32).toString('hex')}`;
  const merchantTokenLast4 = merchantToken.slice(-4);
  const passwordHash = merchantPassword;
  const merchantTokenHash = crypto.createHash('sha256').update(merchantToken).digest('hex');
  const merchantTokenEncrypted = encrypt(merchantToken);
  const payoutApiKey = generatePayoutApiKey();

  let merchant;
  try {
    merchant = await repository.create({
      name,
      email,
      passwordHash,
      status,
      mobile,
      companyName,
      bankName,
      ifsc,
      accountNumberEncrypted: accountNumber ? encrypt(accountNumber) : null,
      aadhaarEncrypted: aadhaarCard ? encrypt(aadhaarCard) : null,
      panEncrypted: panCard ? encrypt(panCard) : null,
      gstin,
      merchantCode,
      merchantTokenHash,
      merchantTokenLast4,
      merchantTokenEncrypted,
      payoutApiKeyHash: payoutApiKey.hash,
      payoutApiKeyLast4: payoutApiKey.last4,
      payoutApiKeyEncrypted: payoutApiKey.encrypted,
      payinEnabled,
      payoutEnabled,
      payinCommission,
      payoutCommission,
      payinDailyLimit,
      payinMinAmount,
      payinMaxAmount,
      payoutDailyLimit,
      payoutMinAmount,
      payoutMaxAmount,
      directFundCommissionEnabled,
      directFundCommissionPercent
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      const conflict = new Error('A merchant with this email already exists');
      conflict.status = 409;
      throw conflict;
    }
    throw error;
  }

  const credentials = { merchantToken, payoutApiKey: payoutApiKey.payoutApiKey };
  if (temporaryPassword) credentials.temporaryPassword = temporaryPassword;
  return {
    merchant: {
      ...present({
        id: merchant.id,
        merchant_code: merchantCode,
        name,
        mobile,
        email,
        company_name: companyName,
        status,
        payin_enabled: payinEnabled,
        payout_enabled: payoutEnabled,
        payin_commission: payinCommission,
        payout_commission: payoutCommission,
        payin_daily_limit: payinDailyLimit,
        payin_min_amount: payinMinAmount,
        payin_max_amount: payinMaxAmount,
        payout_daily_limit: payoutDailyLimit,
        payout_min_amount: payoutMinAmount,
        payout_max_amount: payoutMaxAmount,
        direct_fund_commission_enabled: directFundCommissionEnabled,
        direct_fund_commission_percent: directFundCommissionPercent,
        merchant_token_last4: merchantTokenLast4,
        wallet_balance: 0,
        total_commission: 0,
        created_at: merchant.created_at,
        updated_at: merchant.updated_at,
        details_created_at: merchant.details_created_at,
        details_updated_at: merchant.details_updated_at
      }),
      bankName,
      ifsc,
      accountNumber,
      aadhaarCard,
      panCard,
      gstin
    },
    credentials
  };
};

exports.getAll = async (query) => {
  const options = listOptions(query);
  const { rows, total } = await repository.getAll(options);
  const totalPages = Math.ceil(total / options.limit);
  return {
    merchants: rows.map(row => ({
      ...present(row),
      panelUrl: merchantPanelUrl
    })),
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages,
      hasNextPage: options.page < totalPages,
      hasPreviousPage: options.page > 1 && total > 0
    },
    filters: {
      search: options.search || null,
      status: options.status || null,
      payinEnabled: options.payinEnabled === undefined ? null : options.payinEnabled,
      payoutEnabled: options.payoutEnabled === undefined ? null : options.payoutEnabled
    }
  };
};

exports.getByCode = async (merchantCode) => {
  const row = await repository.getByCode(merchantCode);
  if (!row) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }

  return presentFullProfile(row);
};

exports.loginAsMerchant = async (merchantCode) => {
  const merchant = await repository.getByCode(merchantCode);
  if (!merchant) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  if (merchant.status !== 'active') {
    const error = new Error('Cannot log in as an inactive merchant');
    error.status = 403;
    throw error;
  }

  return {
    token: generate({ id: merchant.id, role: 'merchant' }),
    tokenType: 'Bearer',
    expiresIn: '7d',
    panelUrl: merchantPanelUrl,
    merchant: {
      id: merchant.id,
      merchantId: merchant.merchant_code,
      name: merchant.name,
      email: merchant.email,
      mobile: merchant.mobile || null,
      companyName: merchant.company_name || null,
      status: merchant.status,
      payinEnabled: Boolean(merchant.payin_enabled),
      payoutEnabled: Boolean(merchant.payout_enabled)
    }
  };
};

exports.getProfileById = async (merchantId) => {
  const row = await repository.getProfileById(merchantId);
  if (!row) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return presentFullProfile(row, true);
};

async function updateMerchant(merchantCode, input, allowedFields) {
  const { merchantUpdates, detailUpdates } = normalizeUpdate(input, allowedFields);
  const limitFields = [
    'payinMinAmount', 'payinMaxAmount', 'payoutMinAmount', 'payoutMaxAmount'
  ];
  if (limitFields.some(field => detailUpdates[field] !== undefined)) {
    const current = await repository.getByCode(merchantCode);
    if (!current) {
      const error = new Error('Merchant not found');
      error.status = 404;
      throw error;
    }
    validateLimitRanges({
      payinMinAmount: detailUpdates.payinMinAmount === undefined
        ? current.payin_min_amount
        : detailUpdates.payinMinAmount,
      payinMaxAmount: detailUpdates.payinMaxAmount === undefined
        ? current.payin_max_amount
        : detailUpdates.payinMaxAmount,
      payoutMinAmount: detailUpdates.payoutMinAmount === undefined
        ? current.payout_min_amount
        : detailUpdates.payoutMinAmount,
      payoutMaxAmount: detailUpdates.payoutMaxAmount === undefined
        ? current.payout_max_amount
        : detailUpdates.payoutMaxAmount
    });
  }
  try {
    const updated = await repository.updateByCode(merchantCode, merchantUpdates, detailUpdates);
    if (!updated) {
      const error = new Error('Merchant not found');
      error.status = 404;
      throw error;
    }
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      const conflict = new Error('A merchant with this email already exists');
      conflict.status = 409;
      throw conflict;
    }
    throw error;
  }
  return exports.getByCode(merchantCode);
}

exports.updateByCode = (merchantCode, input) =>
  updateMerchant(merchantCode, input, merchantUpdateFields);

exports.updateDetails = (merchantCode, input) =>
  updateMerchant(merchantCode, input, merchantDetailUpdateFields);

function presentPayinGatewayAssignment(row) {
  const gateways = row.gateways.map(gateway => ({
    id: Number(gateway.gateway_account_id),
    providerName: gateway.provider_name,
    code: gateway.gateway_code,
    direction: gateway.direction,
    paymentMethods: gateway.payment_methods
      ? (Array.isArray(gateway.payment_methods) ? gateway.payment_methods : JSON.parse(gateway.payment_methods))
      : [],
    status: gateway.status
  }));
  return {
    merchantId: row.merchant_code,
    gateway: gateways[0] || null,
    gateways,
    gatewayAccountIds: gateways.map(gateway => gateway.id)
  };
}

exports.getPayinGatewayAssignment = async (merchantCode) => {
  const row = await repository.getPayinGatewayAssignmentByCode(merchantCode);
  if (!row) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return presentPayinGatewayAssignment(row);
};

exports.assignPayinGateway = async (merchantCode, input, adminId) => {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      (!Object.prototype.hasOwnProperty.call(input, 'gatewayAccountId') &&
       !Object.prototype.hasOwnProperty.call(input, 'gatewayAccountIds'))) {
    invalid('A gatewayAccountId or gatewayAccountIds field is required');
  }
  for (const field of Object.keys(input)) {
    if (!['gatewayAccountId', 'gatewayAccountIds'].includes(field)) {
      invalid(`Field ${field} cannot be updated`);
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, 'gatewayAccountId') &&
      Object.prototype.hasOwnProperty.call(input, 'gatewayAccountIds')) {
    invalid('Provide gatewayAccountId or gatewayAccountIds, not both');
  }

  let gatewayAccountIds;
  if (Object.prototype.hasOwnProperty.call(input, 'gatewayAccountIds')) {
    if (!Array.isArray(input.gatewayAccountIds)) invalid('gatewayAccountIds must be an array');
    gatewayAccountIds = gatewayIds(input.gatewayAccountIds, 'gatewayAccountIds');
  } else {
    gatewayAccountIds = input.gatewayAccountId === null
      ? []
      : gatewayIds(input.gatewayAccountId, 'gatewayAccountId');
  }
  for (const id of gatewayAccountIds) {
    const account = await gatewayService.getPayinIntegrationAccount(id);
    if (account.code === 'TRUSTPAY24' &&
        !account.paymentMethods.some(method => String(method).toUpperCase() === 'UPI')) {
      invalid('Assigned TRUSTPAY24 gateways must have UPI enabled');
    }
  }

  if (!(await repository.assignPayinGatewayByCode(merchantCode, gatewayAccountIds, adminId))) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return exports.getPayinGatewayAssignment(merchantCode);
};

function presentPayoutGatewayAssignment(row) {
  const gateways = row.gateways.map(gateway => ({
    id: Number(gateway.gateway_account_id),
    providerName: gateway.provider_name,
    code: gateway.gateway_code,
    direction: gateway.direction,
    paymentMethods: gateway.payment_methods
      ? (Array.isArray(gateway.payment_methods) ? gateway.payment_methods : JSON.parse(gateway.payment_methods))
      : [],
    status: gateway.status
  }));
  return {
    merchantId: row.merchant_code,
    gateway: gateways[0] || null,
    gateways,
    gatewayAccountIds: gateways.map(gateway => gateway.id)
  };
}

exports.getPayoutGatewayAssignment = async (merchantCode) => {
  const row = await repository.getPayoutGatewayAssignmentByCode(merchantCode);
  if (!row) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return presentPayoutGatewayAssignment(row);
};

exports.assignPayoutGateway = async (merchantCode, input, adminId) => {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      (!Object.prototype.hasOwnProperty.call(input, 'gatewayAccountId') &&
       !Object.prototype.hasOwnProperty.call(input, 'gatewayAccountIds'))) {
    invalid('A gatewayAccountId or gatewayAccountIds field is required');
  }
  for (const field of Object.keys(input)) {
    if (!['gatewayAccountId', 'gatewayAccountIds'].includes(field)) {
      invalid(`Field ${field} cannot be updated`);
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, 'gatewayAccountId') &&
      Object.prototype.hasOwnProperty.call(input, 'gatewayAccountIds')) {
    invalid('Provide gatewayAccountId or gatewayAccountIds, not both');
  }

  let gatewayAccountIds;
  if (Object.prototype.hasOwnProperty.call(input, 'gatewayAccountIds')) {
    if (!Array.isArray(input.gatewayAccountIds)) invalid('gatewayAccountIds must be an array');
    gatewayAccountIds = gatewayIds(input.gatewayAccountIds, 'gatewayAccountIds');
  } else {
    gatewayAccountIds = input.gatewayAccountId === null
      ? []
      : gatewayIds(input.gatewayAccountId, 'gatewayAccountId');
  }
  for (const id of gatewayAccountIds) {
    await gatewayService.getPayoutIntegrationAccount(id);
  }

  if (!(await repository.assignPayoutGatewayByCode(merchantCode, gatewayAccountIds, adminId))) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return exports.getPayoutGatewayAssignment(merchantCode);
};

exports.getPayinGatewayAssignmentLogs = async (merchantCode, query) => {
  if (!query || typeof query !== 'object' || Array.isArray(query)) {
    invalid('Gateway assignment log filters must be query parameters');
  }
  const page = paginationNumber(queryString(query, 'page'), 'Page', 1, Number.MAX_SAFE_INTEGER);
  const limit = paginationNumber(queryString(query, 'limit'), 'Limit', 20, 100);
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) invalid('Page is too large');

  const merchant = await repository.getPayinGatewayAssignmentByCode(merchantCode);
  if (!merchant) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  const result = await repository.listPayinGatewayAssignmentLogs(merchantCode, {
    limit,
    offset
  });
  const totalPages = Math.ceil(result.total / limit);
  return {
    logs: result.rows.map(row => ({
      id: row.id,
      merchantId: row.merchant_code,
      previousGatewayAccountId: row.previous_gateway_account_id === null
        ? null
        : Number(row.previous_gateway_account_id),
      gatewayAccountId: row.gateway_account_id === null
        ? null
        : Number(row.gateway_account_id),
      adminId: row.admin_id === null ? null : Number(row.admin_id),
      adminName: row.admin_name,
      assignedAt: toKolkataIso(row.assigned_at)
    })),
    pagination: {
      page,
      limit,
      total: result.total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && result.total > 0
    }
  };
};

exports.getPayoutGatewayAssignmentLogs = async (merchantCode, query) => {
  if (!query || typeof query !== 'object' || Array.isArray(query)) {
    invalid('Gateway assignment log filters must be query parameters');
  }
  const page = paginationNumber(queryString(query, 'page'), 'Page', 1, Number.MAX_SAFE_INTEGER);
  const limit = paginationNumber(queryString(query, 'limit'), 'Limit', 20, 100);
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) invalid('Page is too large');

  const merchant = await repository.getPayoutGatewayAssignmentByCode(merchantCode);
  if (!merchant) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  const result = await repository.listPayoutGatewayAssignmentLogs(merchantCode, {
    limit,
    offset
  });
  const totalPages = Math.ceil(result.total / limit);
  return {
    logs: result.rows.map(row => ({
      id: row.id,
      merchantId: row.merchant_code,
      previousGatewayAccountId: row.previous_gateway_account_id === null
        ? null
        : Number(row.previous_gateway_account_id),
      gatewayAccountId: row.gateway_account_id === null
        ? null
        : Number(row.gateway_account_id),
      adminId: row.admin_id === null ? null : Number(row.admin_id),
      adminName: row.admin_name,
      assignedAt: toKolkataIso(row.assigned_at)
    })),
    pagination: {
      page,
      limit,
      total: result.total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && result.total > 0
    }
  };
};

exports.updateProfile = async (merchantId, input) => {
  const profileFields = new Set(['name', 'email', 'mobile', 'companyName']);
  const { merchantUpdates, detailUpdates } = normalizeUpdate(input, profileFields);
  try {
    const updated = await repository.updateProfileById(merchantId, merchantUpdates, detailUpdates);
    if (!updated) {
      const error = new Error('Merchant not found');
      error.status = 404;
      throw error;
    }
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      const conflict = new Error('A merchant with this email already exists');
      conflict.status = 409;
      throw conflict;
    }
    throw error;
  }

  const merchant = await repository.findForAuthentication(merchantId);
  return {
    merchant: {
      id: merchant.id,
      merchantId: merchant.merchant_code,
      name: merchant.name,
      email: merchant.email,
      mobile: merchant.mobile,
      companyName: merchant.company_name,
      status: merchant.status,
      payinEnabled: Boolean(merchant.payin_enabled),
      payoutEnabled: Boolean(merchant.payout_enabled)
    }
  };
};

exports.getWebhooks = async (merchantId) => {
  const config = await repository.getWebhookConfigsById(merchantId);
  if (!config) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }

  return {
    deliveryImplemented: false,
    webhooks: [
      {
        type: 'payin',
        url: config.webhook_url || null,
        enabled: Boolean(config.webhook_enabled),
        possibleStatuses: ['pending', 'succeeded', 'failed', 'refunded'],
        payload: {
          reference: 'PAYIN_REFERENCE',
          orderId: 'ORDER_ID',
          amount: 100,
          currency: 'INR',
          status: 'succeeded',
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      },
      {
        type: 'payout',
        url: config.payout_webhook_url || null,
        enabled: Boolean(config.payout_webhook_enabled),
        possibleStatuses: ['pending', 'succeeded', 'failed'],
        payload: {
          reference: 'PAYOUT_REFERENCE',
          orderId: 'ORDER_ID',
          amount: 100,
          currency: 'INR',
          status: 'succeeded',
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      }
    ]
  };
};

exports.getWebhookUrl = async (merchantId) => {
  const row = await repository.getWebhookUrlById(merchantId);
  if (!row) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return { webhookUrl: row.webhook_url || null };
};

exports.updateWebhookUrl = async (merchantId, input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      !Object.prototype.hasOwnProperty.call(input, 'webhookUrl')) {
    invalid('A webhookUrl field is required');
  }
  for (const field of Object.keys(input)) {
    if (field !== 'webhookUrl') invalid(`Field ${field} cannot be updated`);
  }
  if (input.webhookUrl === undefined) invalid('Webhook URL must be a string or null');

  const value = webhookUrl(input.webhookUrl);
  const updated = await repository.updateWebhookUrlById(merchantId, value);
  if (!updated) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return { webhookUrl: value };
};

exports.updateWebhookConfig = async (merchantId, input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('A webhook configuration object is required');
  }
  for (const field of Object.keys(input)) {
    if (!['url', 'enabled', 'signingSecret'].includes(field)) {
      invalid(`Field ${field} cannot be updated`);
    }
  }
  if (!Object.prototype.hasOwnProperty.call(input, 'url')) {
    invalid('A webhook URL is required');
  }
  if (typeof input.enabled !== 'boolean') {
    invalid('Webhook enabled must be true or false');
  }

  const url = webhookUrl(input.url);
  if (input.enabled && !url) invalid('A webhook URL is required when webhooks are enabled');

  let secretForResponse = null;
  let signingSecretEncrypted;
  let secretMode = 'keep';
  if (Object.prototype.hasOwnProperty.call(input, 'signingSecret')) {
    const secret = input.signingSecret;
    if (secret === null || (typeof secret === 'string' && !secret.trim())) {
      if (input.enabled) invalid('A signing secret is required when webhooks are enabled');
      secretMode = 'clear';
    } else {
      if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32 ||
          Buffer.byteLength(secret, 'utf8') > 256) {
        invalid('Signing secret must be between 32 and 256 UTF-8 bytes');
      }
      secretForResponse = secret;
      signingSecretEncrypted = encrypt(secret);
      secretMode = 'replace';
    }
  } else if (input.enabled) {
    secretForResponse = crypto.randomBytes(32).toString('hex');
    signingSecretEncrypted = encrypt(secretForResponse);
    secretMode = 'if_missing';
  }

  const config = await repository.updateWebhookConfigById(merchantId, {
    url,
    enabled: input.enabled,
    signingSecretEncrypted,
    secretMode
  });
  if (!config) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }

  return {
    url: config.webhook_url || null,
    enabled: Boolean(config.webhook_enabled),
    signingSecretConfigured: Boolean(config.webhook_signing_secret_encrypted),
    signingSecret: secretMode === 'replace' || config.signingSecretCreated
      ? secretForResponse
      : null
  };
};

exports.getPayoutWebhookUrl = async (merchantId) => {
  const row = await repository.getPayoutWebhookUrlById(merchantId);
  if (!row) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return { payoutWebhookUrl: row.payout_webhook_url || null };
};

exports.updatePayoutWebhookConfig = async (merchantId, input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('A payout webhook configuration object is required');
  }
  for (const field of Object.keys(input)) {
    if (!['url', 'enabled', 'signingSecret'].includes(field)) {
      invalid(`Field ${field} cannot be updated`);
    }
  }
  if (!Object.prototype.hasOwnProperty.call(input, 'url')) {
    invalid('A payout webhook URL is required');
  }
  if (typeof input.enabled !== 'boolean') {
    invalid('Payout webhook enabled must be true or false');
  }

  const url = webhookUrl(input.url);
  if (input.enabled && !url) {
    invalid('A payout webhook URL is required when payout webhooks are enabled');
  }

  let secretForResponse = null;
  let signingSecretEncrypted;
  let secretMode = 'keep';
  if (Object.prototype.hasOwnProperty.call(input, 'signingSecret')) {
    const secret = input.signingSecret;
    if (secret === null || (typeof secret === 'string' && !secret.trim())) {
      if (input.enabled) {
        invalid('A signing secret is required when payout webhooks are enabled');
      }
      secretMode = 'clear';
    } else {
      if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32 ||
          Buffer.byteLength(secret, 'utf8') > 256) {
        invalid('Signing secret must be between 32 and 256 UTF-8 bytes');
      }
      secretForResponse = secret;
      signingSecretEncrypted = encrypt(secret);
      secretMode = 'replace';
    }
  } else if (input.enabled) {
    secretForResponse = crypto.randomBytes(32).toString('hex');
    signingSecretEncrypted = encrypt(secretForResponse);
    secretMode = 'if_missing';
  }

  const config = await repository.updatePayoutWebhookConfigById(merchantId, {
    url,
    enabled: input.enabled,
    signingSecretEncrypted,
    secretMode
  });
  if (!config) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }

  return {
    url: config.payout_webhook_url || null,
    enabled: Boolean(config.payout_webhook_enabled),
    signingSecretConfigured: Boolean(config.payout_webhook_signing_secret_encrypted),
    signingSecret: secretMode === 'replace' || config.signingSecretCreated
      ? secretForResponse
      : null
  };
};

exports.resetToken = async (merchantCode) => {
  const merchantToken = `up_live_${crypto.randomBytes(32).toString('hex')}`;
  const tokenHash = crypto.createHash('sha256').update(merchantToken).digest('hex');
  const updated = await repository.resetToken(
    merchantCode,
    tokenHash,
    merchantToken.slice(-4),
    encrypt(merchantToken)
  );
  if (!updated) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  const merchant = await exports.getByCode(merchantCode);
  return { merchantId: merchantCode, merchantToken, updatedAt: merchant.updatedAt };
};

exports.resetPayoutApiKey = async (merchantCode) => {
  const payoutApiKey = generatePayoutApiKey();
  const updated = await repository.resetPayoutApiKey(
    merchantCode,
    payoutApiKey.hash,
    payoutApiKey.last4,
    payoutApiKey.encrypted
  );
  if (!updated) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  const merchant = await exports.getByCode(merchantCode);
  return { merchantCode, payoutApiKey: payoutApiKey.payoutApiKey, updatedAt: merchant.updatedAt };
};

exports.getPayoutApiKey = async (merchantCode) => {
  const record = await repository.getPayoutApiKey(merchantCode);
  if (!record) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  if (!record.payout_api_key_encrypted) {
    const error = new Error('Payout API key is not available for reveal; rotate it to save an encrypted copy');
    error.status = 409;
    throw error;
  }
  return {
    merchantCode,
    payoutApiKey: decrypt(record.payout_api_key_encrypted)
  };
};

function presentLedgerEntry(row) {
  return {
    id: row.id,
    type: row.entry_type,
    amount: Number(row.amount),
    commissionAmount: Number(row.commission_amount),
    balanceAfter: Number(row.balance_after),
    reference: row.reference,
    description: row.description,
    createdAt: toKolkataIso(row.created_at)
  };
}

exports.getLedger = async (merchantCode) => {
  const merchant = await repository.getByCode(merchantCode);
  if (!merchant) {
    const error = new Error('Merchant not found');
    error.status = 404;
    throw error;
  }
  return (await repository.getLedger(merchantCode)).map(presentLedgerEntry);
};

exports.createLedgerEntry = async (merchantCode, input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('A wallet ledger entry object is required');
  }
  const type = input.type;
  if (!['credit', 'debit', 'commission'].includes(type)) {
    invalid('Type must be credit, debit, or commission');
  }
  const reference = requiredString(input, 'reference', 'Reference', 100);
  if (input.description !== undefined && input.description !== null &&
      typeof input.description !== 'string') {
    invalid('Description must be a string');
  }
  const description = typeof input.description === 'string' ? input.description.trim() || null : null;
  if (description && description.length > 255) invalid('Description must be at most 255 characters');

  const amount = money(input.amount, 'Amount');
  const commissionAmount = money(input.commissionAmount, 'Commission amount');
  if (type === 'commission' ? commissionAmount <= 0 || amount !== 0 : amount <= 0) {
    invalid(type === 'commission'
      ? 'Commission entries require amount 0 and a positive commissionAmount'
      : 'Credit and debit entries require a positive amount');
  }

  try {
    const row = await repository.createLedgerEntry(merchantCode, {
      type, amount, commissionAmount, reference, description
    });
    if (!row) {
      const error = new Error('Merchant not found');
      error.status = 404;
      throw error;
    }
    return presentLedgerEntry(row);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      const conflict = new Error('A ledger entry already exists with this reference');
      conflict.status = 409;
      throw conflict;
    }
    throw error;
  }
};
