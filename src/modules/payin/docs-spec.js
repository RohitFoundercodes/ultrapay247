module.exports = {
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
  errorFormat: {
    standard: { error: 'Error message' },
    providerFailure: {
      error: 'Provider rejection message',
      gateway_response: { status: 409, title: 'Provider error details' }
    }
  },
  endpoints: [
    {
      method: 'POST',
      path: '/api/payin/request',
      description: 'Create a merchant payin. Requires payins enabled for the merchant.',
      headers: { 'Content-Type': 'application/json' },
      request: {
        contentType: 'application/json',
        fields: [
          { name: 'reference', type: 'string', required: true, description: 'Unique merchant reference, 1-100 characters.' },
          { name: 'amount', type: 'number', required: true, description: 'Positive amount with at most two decimal places.' },
          { name: 'currency', type: 'string', required: false, description: 'Three-letter currency code. Defaults to INR for TrustPay24 and USD otherwise.' },
          { name: 'gatewayAccountId', type: 'integer', required: false, description: 'Enabled payin gateway account ID. Required to process through a gateway.' },
          { name: 'method', type: 'string', required: 'TrustPay24', description: 'Enabled payment method; use UPI for TrustPay24.' },
          { name: 'payer.name', type: 'string', required: 'TrustPay24', description: 'Payer name, up to 150 characters.' },
          { name: 'payer.phone', type: 'string', required: 'TrustPay24', description: 'Indian mobile number, optionally prefixed by +91.' },
          { name: 'returnUrl', type: 'string', required: 'TrustPay24', description: 'HTTPS return URL, up to 2048 characters.' },
          { name: 'expiresInSec', type: 'integer', required: false, description: '1-86400 seconds; defaults to 900 for TrustPay24.' },
          { name: 'narration', type: 'string', required: false, description: 'Up to 255 characters; defaults to description or reference.' },
          { name: 'orderId', type: 'string', required: false, description: 'Order ID, up to 100 characters; defaults to reference.' },
          { name: 'providerName', type: 'string', required: false, description: 'Provider display name, up to 100 characters.' },
          { name: 'paymentId', type: 'string', required: false, description: 'External payment ID, up to 100 characters.' },
          { name: 'customerEmail', type: 'string', required: false, description: 'Customer email address, up to 150 characters.' },
          { name: 'description', type: 'string', required: false, description: 'Transaction description, up to 255 characters.' }
        ],
        example: {
          reference: 'PAY-10001',
          orderId: 'ORDER-10001',
          amount: 2500,
          currency: 'INR',
          gatewayAccountId: 1,
          method: 'UPI',
          payer: { name: 'Asha Kumar', phone: '9876543210' },
          returnUrl: 'https://shop.example/payments/return',
          expiresInSec: 900,
          narration: 'Order 10001',
          customerEmail: 'asha@example.com',
          description: 'Order 10001'
        }
      },
      successResponses: [
        {
          status: 201,
          description: 'Payin created with pending status. TrustPay24 gatewayResponse and checkoutUrl are returned when gateway processing is configured.',
          example: {
            id: 123,
            merchant_id: 45,
            reference: 'PAY-10001',
            order_id: 'ORDER-10001',
            gateway_account_id: 1,
            provider_name: 'TrustPay24',
            amount: 2500,
            commission_amount: 25,
            net_amount: 2475,
            payment_id: 'gateway-payment-id',
            currency: 'INR',
            status: 'pending',
            checkoutUrl: 'https://backend.ultrapay247.com/checkout/<signed-token>',
            gatewayResponse: { id: 'provider-payment-id', status: 'CREATED' }
          }
        }
      ],
      errorResponses: [
        {
          status: 400,
          messages: [
            'A payin request object is required',
            'A valid positive amount with at most two decimal places is required',
            'Payment reference is required and must be at most 100 characters',
            'Gateway account ID is invalid',
            'Payin gateway account not found or disabled',
            'Currency must be a three-letter code',
            'Customer email must be at most 150 characters',
            'Customer email is invalid',
            'Order ID must be at most 100 characters',
            'Provider name must be at most 100 characters',
            'Payment ID must be at most 100 characters',
            'Description must be at most 255 characters',
            'Payin amount is below the merchant minimum',
            'Payin amount exceeds the merchant maximum',
            'Payin daily limit exceeded for {currency}',
            'TrustPay24 payins must use INR',
            'Payment method is required for TrustPay24',
            'Payment method is not enabled for this gateway account',
            'Payer details are required for TrustPay24',
            'Payer name is required and must be at most 150 characters',
            'Payer phone must be a 10-digit Indian mobile number starting with 6-9, optionally prefixed with +91',
            'A valid HTTPS return URL is required for TrustPay24',
            'expiresInSec must be an integer between 1 and 86400',
            'Narration is required and must be at most 255 characters'
          ]
        },
        { status: 401, messages: ['Merchant authentication required'] },
        { status: 403, messages: ['Merchant access required', 'Payin is disabled for this merchant'] },
        { status: 404, messages: ['Merchant not found'] },
        { status: 409, messages: ['Payment reference already exists'] },
        { status: 500, messages: ['Internal server error'] },
        {
          status: 502,
          messages: [
            'TrustPay24 returned an oversized response',
            'TrustPay24 returned an invalid response',
            'TrustPay24 request timed out',
            'Unable to reach TrustPay24 ({errorCode})',
            'TrustPay24 rejected the payin request (HTTP {providerStatus})'
          ]
        },
        {
          status: 503,
          messages: [
            'TrustPay24 credentials are not configured; set TRUSTPAY24_API_KEY and TRUSTPAY24_API_SECRET'
          ]
        }
      ]
    },
    {
      method: 'GET',
      path: '/api/payin/request',
      description: 'List this merchant’s payins and summary statistics.',
      queryParameters: [
        { name: 'search', description: 'Search reference, order/payment ID, merchant, or provider; maximum 100 characters.' },
        { name: 'provider', description: 'Filter by provider name; maximum 100 characters.' },
        { name: 'status', values: ['pending', 'succeeded', 'failed', 'refunded'] },
        { name: 'settlement', values: ['pending', 'settled', 'failed'] },
        { name: 'from', description: 'Inclusive start date in YYYY-MM-DD format.' },
        { name: 'to', description: 'Inclusive end date in YYYY-MM-DD format.' },
        { name: 'page', description: 'Positive integer; defaults to 1.' },
        { name: 'limit', description: '1-100; defaults to 20.' }
      ],
      successResponses: [
        {
          status: 200,
          example: {
            stats: {
              totalPayin: 2500,
              todayPayin: 2500,
              successfulPayin: 2500,
              pendingPayin: 0,
              failedPayin: 0,
              totalCommission: 25
            },
            transactions: [],
            pagination: { page: 1, limit: 20, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false },
            filters: { search: null, merchantId: null, provider: null, status: null, settlement: null, from: null, to: null }
          }
        }
      ],
      errorResponses: [
        {
          status: 400,
          messages: [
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
          ]
        },
        { status: 401, messages: ['Merchant authentication required'] },
        { status: 403, messages: ['Merchant access required'] }
      ]
    },
    {
      method: 'GET',
      path: '/api/payin/request/:id',
      description: 'Get one payin by its numeric database ID. Results are scoped to the authenticated merchant.',
      successResponses: [
        {
          status: 200,
          example: {
            id: 123,
            reference: 'PAY-10001',
            order_id: 'ORDER-10001',
            amount: 2500,
            commission_amount: 25,
            net_amount: 2475,
            currency: 'INR',
            status: 'pending'
          }
        }
      ],
      errorResponses: [
        { status: 401, messages: ['Merchant authentication required'] },
        { status: 403, messages: ['Merchant access required'] },
        { status: 404, messages: ['Payment not found'] }
      ]
    }
  ]
};
