function errorRows(httpCode, status, messages) {
  return messages.map((message) => ({
    httpCode,
    status,
    reason: message,
    description: message,
    sampleResponse: { error: message }
  }));
}

const createPayinErrors = [
  ...errorRows(400, 'VALIDATION_ERROR', [
    'A payin request object is required',
    'A valid positive amount with at most two decimal places is required',
    'Payment reference is required and must be at most 100 characters',
    'Gateway account ID is invalid',
    'Payin gateway account not found or disabled',
    'Currency must be a three-letter code',
    'Payment details are invalid or incomplete for the selected gateway',
    'Payin amount is outside the merchant limits',
    'Payin daily limit exceeded',
    'Customer email is invalid',
    'Order ID, provider name, payment ID, or description exceeds its maximum length'
  ]),
  ...errorRows(401, 'AUTHENTICATION_ERROR', ['Merchant authentication required']),
  ...errorRows(403, 'FORBIDDEN', [
    'Merchant access required',
    'Payin is disabled for this merchant'
  ]),
  ...errorRows(404, 'NOT_FOUND', ['Merchant not found']),
  ...errorRows(409, 'CONFLICT', ['Payment reference already exists']),
  ...errorRows(500, 'INTERNAL_ERROR', ['Internal server error']),
  ...errorRows(502, 'GATEWAY_ERROR', ['The selected payment gateway could not process the request']),
  ...errorRows(503, 'GATEWAY_CONFIGURATION_ERROR', ['The selected payment gateway is not configured']),
  {
    httpCode: 'Provider 4xx or 502',
    status: 'GATEWAY_REJECTED',
    reason: 'The payment gateway rejected the payin request',
    description: 'The response includes the gateway status and message when available.',
    sampleResponse: {
      error: 'Payment gateway rejected the request',
      gateway_response: { status: 409, title: 'Provider rejection reason' }
    }
  }
];

const listPayinErrors = [
  ...errorRows(400, 'VALIDATION_ERROR', [
    'Payin filters must be query parameters',
    '{filter} must be a single string value',
    'Search must be at most 100 characters',
    'Merchant ID cannot be filtered on a merchant payin list',
    'Merchant ID must be at most 40 characters',
    'Provider must be at most 100 characters',
    'Invalid payment status',
    'Invalid settlement status',
    'From date must use YYYY-MM-DD',
    'To date must use YYYY-MM-DD',
    'From date cannot be after to date',
    'Page must be a positive integer',
    'Limit must be between 1 and 100',
    'Page is too large'
  ]),
  ...errorRows(401, 'AUTHENTICATION_ERROR', ['Merchant authentication required']),
  ...errorRows(403, 'FORBIDDEN', ['Merchant access required'])
];

module.exports = {
  version: '1.0',
  authentication: {
    required: true,
    methods: [
      {
        name: 'Merchant token',
        headers: {
          'X-Merchant-Id': 'Your merchant code',
          'X-Merchant-Token': 'Your merchant token'
        }
      },
      {
        name: 'Merchant JWT',
        headers: {
          Authorization: 'Bearer <merchant-jwt>'
        }
      }
    ]
  },
  apis: [
    {
      id: 1,
      apiName: 'Create Payin Request',
      method: 'POST',
      endpointUrl: '/api/payin/request',
      description: 'Create a payin using an enabled gateway account.',
      requestHeaders: { 'Content-Type': 'application/json' },
      requestParameters: {
        reference: 'PAY-10001',
        orderId: 'ORDER-10001',
        amount: 2500,
        currency: 'INR',
        gatewayAccountId: 1
      },
      parameterDetails: [
        { name: 'reference', type: 'string', required: true, description: 'Unique merchant reference, 1-100 characters.' },
        { name: 'orderId', type: 'string', required: false, description: 'Up to 100 characters; defaults to reference.' },
        { name: 'amount', type: 'number', required: true, description: 'Positive amount with at most two decimal places.' },
        { name: 'currency', type: 'string', required: false, description: 'Three-letter currency code; the gateway default is used when omitted.' },
        { name: 'gatewayAccountId', type: 'integer', required: false, description: 'ID of an enabled payin gateway account. Gateway-specific payment details may also be required.' },
        { name: 'method', type: 'string', required: false, description: 'Payment method supported by the selected gateway.' },
        { name: 'payer', type: 'object', required: false, description: 'Payer details required by some gateways.' },
        { name: 'returnUrl', type: 'string', required: false, description: 'HTTPS return URL required by some gateways.' },
        { name: 'expiresInSec', type: 'integer', required: false, description: 'Request expiry in seconds; accepted range is 1-86400.' },
        { name: 'narration', type: 'string', required: false, description: 'Payment description, up to 255 characters.' },
        { name: 'customerEmail', type: 'string', required: false, description: 'Valid customer email address, up to 150 characters.' },
        { name: 'description', type: 'string', required: false, description: 'Transaction description, up to 255 characters.' }
      ],
      successResponse: {
        id: 123,
        merchant_id: 45,
        reference: 'PAY-10001',
        order_id: 'ORDER-10001',
        gateway_account_id: 1,
        amount: 2500,
        commission_amount: 25,
        net_amount: 2475,
        payment_id: 'gateway-payment-id',
        currency: 'INR',
        status: 'pending',
        checkoutUrl: 'https://backend.ultrapay247.com/checkout/<signed-token>',
        gatewayResponse: { id: 'provider-payment-id', status: 'CREATED' }
      },
      errorResponses: createPayinErrors
    },
    {
      id: 2,
      apiName: 'Check Payin Status',
      method: 'GET',
      endpointUrl: '/api/payin/request/:id',
      description: 'Get one payin by its numeric database ID. Results are scoped to the authenticated merchant.',
      requestParameters: { id: 123 },
      successResponse: {
        id: 123,
        reference: 'PAY-10001',
        order_id: 'ORDER-10001',
        amount: 2500,
        commission_amount: 25,
        net_amount: 2475,
        currency: 'INR',
        status: 'pending'
      },
      errorResponses: [
        ...errorRows(401, 'AUTHENTICATION_ERROR', ['Merchant authentication required']),
        ...errorRows(403, 'FORBIDDEN', ['Merchant access required']),
        ...errorRows(404, 'NOT_FOUND', ['Payment not found'])
      ]
    },
    {
      id: 3,
      apiName: 'List Payin Requests',
      method: 'GET',
      endpointUrl: '/api/payin/request',
      description: 'List this merchant’s payins and summary statistics.',
      requestParameters: {
        search: 'PAY-10001',
        status: 'succeeded',
        settlement: 'settled',
        from: '2026-12-01',
        to: '2026-12-08',
        page: 1,
        limit: 20
      },
      parameterDetails: [
        { name: 'search', type: 'string', required: false, description: 'Reference, order/payment ID, merchant, or provider; max 100 characters.' },
        { name: 'provider', type: 'string', required: false, description: 'Provider name; max 100 characters.' },
        { name: 'status', type: 'string', required: false, description: 'pending, succeeded, failed, or refunded.' },
        { name: 'settlement', type: 'string', required: false, description: 'pending, settled, or failed.' },
        { name: 'from', type: 'date', required: false, description: 'Inclusive start date in YYYY-MM-DD format.' },
        { name: 'to', type: 'date', required: false, description: 'Inclusive end date in YYYY-MM-DD format.' },
        { name: 'page', type: 'integer', required: false, description: 'Positive integer; defaults to 1.' },
        { name: 'limit', type: 'integer', required: false, description: '1-100; defaults to 20.' }
      ],
      successResponse: {
        stats: {
          totalPayin: 2500,
          todayPayin: 2500,
          successfulPayin: 2500,
          pendingPayin: 0,
          failedPayin: 0,
          totalCommission: 25
        },
        transactions: [],
        pagination: {
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false
        },
        filters: {
          search: null,
          merchantId: null,
          provider: null,
          status: null,
          settlement: null,
          from: null,
          to: null
        }
      },
      errorResponses: listPayinErrors
    }
  ]
};
