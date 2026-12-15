module.exports = {
  version: '1.0',
  apis: [
    {
      method: 'POST',
      endpointUrl: '/api/payin/request',
      headers: {
        'X-Merchant-Id': '<your-merchant-code>',
        'Content-Type': 'application/json'
      },
      requestPayload: {
        reference: 'PAY-10001',
        orderId: 'ORDER-10001',
        amount: 2500,
        currency: 'INR'
      },
      description: 'gatewayAccountId is optional. When omitted, the next enabled assigned payin gateway is selected in round-robin order.',
      response: {
        id: 123,
        reference: 'PAY-10001',
        order_id: 'ORDER-10001',
        amount: 2500,
        currency: 'INR',
        status: 'pending',
        checkoutUrl: 'https://backend.ultrapay247.com/checkout/<signed-token>'
      },
      errorMessages: [
        '400: Invalid request',
        '401: Merchant authentication required',
        '403: Payin is disabled for this merchant',
        '404: Merchant not found',
        '409: Payment reference already exists',
        '502: Payment gateway error',
        '503: Payment gateway is not configured'
      ]
    },
    {
      method: 'GET',
      endpointUrl: '/api/payin/request/:id',
      headers: {
        'X-Merchant-Id': '<your-merchant-code>',
        'Content-Type': 'application/json'
      },
      requestPayload: {},
      response: {
        id: 123,
        reference: 'PAY-10001',
        order_id: 'ORDER-10001',
        amount: 2500,
        currency: 'INR',
        status: 'pending'
      },
      errorMessages: [
        '401: Merchant authentication required',
        '403: Merchant access required',
        '404: Payment not found'
      ]
    },
    {
      method: 'GET',
      endpointUrl: '/api/payin/request',
      headers: {
        'X-Merchant-Id': '<your-merchant-code>',
        'Content-Type': 'application/json'
      },
      requestPayload: {
        status: 'succeeded',
        page: 1,
        limit: 20
      },
      response: {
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
        }
      },
      errorMessages: [
        '400: Invalid request',
        '401: Merchant authentication required',
        '403: Merchant access required'
      ]
    }
  ]
};
