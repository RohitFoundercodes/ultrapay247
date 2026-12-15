# UltraPay

UltraPay is a payment gateway API built with Express and MySQL.

## Endpoints

- `GET /health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/webhooks`
- `GET /api/auth/webhook`
- `PATCH /api/auth/webhook`
- `GET /api/auth/payout-webhook`
- `PATCH /api/merchant/webhook`
- `PATCH /api/merchant/payout-webhook`
- `GET /api/auth/me`
- `PATCH /api/auth/me`
- `PATCH /api/auth/change-password`
- `GET /api/dashboard`
- `POST /api/admin/login`
- `GET /api/admin/dashboard`
- `GET /api/admin/login-logs`
- `PATCH /api/admin/change-password`
- `POST /api/admin/merchants`
- `GET /api/admin/merchants`
- `GET /api/admin/merchants/:merchantId`
- `PATCH /api/admin/merchants/:merchantId`
- `PATCH /api/admin/merchants/:merchantId/details`
- `GET /api/admin/merchants/:merchantId/payin-gateway`
- `PATCH /api/admin/merchants/:merchantId/payin-gateway`
- `GET /api/admin/merchants/:merchantId/payin-gateway/logs`
- `GET /api/admin/merchants/:merchantId/payout-gateway`
- `PATCH /api/admin/merchants/:merchantId/payout-gateway`
- `GET /api/admin/merchants/:merchantId/payout-gateway/logs`
- `PATCH /api/admin/merchants/:merchantId/status`
- `POST /api/admin/merchants/:merchantId/token/reset`
- `GET /api/admin/merchants/:merchantId/payout-api-key`
- `POST /api/admin/merchants/:merchantId/payout-api-key/reset`
- `GET /api/admin/merchants/:merchantId/ledger`
- `POST /api/admin/merchants/:merchantId/ledger`
- `GET /api/admin/wallet/summary`
- `GET /api/admin/wallet/merchants`
- `GET /api/admin/wallet/merchants/:merchantId/summary`
- `GET /api/admin/wallet/merchants/:merchantId/transactions`
- `GET /api/admin/wallet/transactions`
- `GET /api/admin/wallet/statement.csv`
- `POST /api/admin/wallet/merchants/:merchantId/entries`
- `GET /api/admin/settlements`
- `GET /api/admin/settlements/stats`
- `GET /api/admin/settlements/export.csv`
- `GET /api/admin/settlements/daily`
- `GET /api/admin/settlements/daily/stats`
- `GET /api/admin/settlements/daily/export.csv`
- `POST /api/admin/settlements`
- `GET /api/admin/settlements/:settlementId`
- `PATCH /api/admin/settlements/:settlementId/status`
- `GET /api/admin/tickets`
- `GET /api/admin/tickets/stats`
- `GET /api/admin/tickets/:ticketId`
- `POST /api/admin/tickets/:ticketId/messages`
- `PATCH /api/admin/tickets/:ticketId/status`
- `GET /api/admin/gateways`
- `POST /api/admin/gateways`
- `GET /api/admin/gateways/:gatewayId`
- `PATCH /api/admin/gateways/:gatewayId`
- `PATCH /api/admin/gateways/:gatewayId/status`
- `GET /api/admin/payin/stats`
- `GET /api/admin/payin/transactions`
- `GET /api/admin/payin/transactions/:id`
- `PATCH /api/admin/payin/transactions/:id/status`
- `GET /api/admin/payin/export.csv`
- `POST /api/payin/request`
- `GET /api/payin/request`
- `GET /api/payin/request/:id`
- `GET /api/payin/docs`
- `GET /api/payin/docs/page`
- `POST /api/user-payin`
- `GET /api/admin/payout/stats`
- `GET /api/admin/payout/transactions`
- `GET /api/admin/payout/transactions/:id`
- `PATCH /api/admin/payout/transactions/:id/status`
- `GET /api/admin/payout/export.csv`
- `GET /api/tickets`
- `POST /api/tickets`
- `GET /api/tickets/:ticketId`
- `POST /api/tickets/:ticketId/messages`
- `GET /api/payments`
- `POST /api/payments`
- `GET /api/payments/:id`
- `PATCH /api/payments/:id/status`
- `GET /checkout/:token`
- `GET /api/checkout/:token`
- `POST /api/payouts`
- `POST /api/payouts/request`
- `GET /api/payouts/docs`
- `GET /api/payouts/docs/page`
- `GET /api/payouts`
- `GET   /api/payouts/:id`
- `POST  /api/withdrawals`
- `GET   /api/withdrawals`
- `GET   /api/withdrawals/:requestId`
- `GET   /api/admin/withdrawals`
- `PATCH /api/admin/withdrawals/:requestId/status`
- `GET   /api/notifications`
- `PATCH /api/notifications/:id/read`
- `PATCH /api/notifications/read-all`
- `GET   /api/admin/notifications`f  
- `PATCH /api/admin/notifications/:id/read`
- `PATCH /api/admin/notifications/read-all`

Payin, payment, and payout endpoints accept a merchant JWT or the generated
`X-Merchant-Id` and `X-Merchant-Token` headers. The separate hosted payin
endpoint accepts only the merchant code and token headers. Payout requests
require payout to be enabled for the merchant. Admin payout endpoints require an admin JWT.
Payout creation records a pending request. When an enabled TrustPay24 or
PayoutPanel payout gateway is selected, it also submits the payout to that
provider; other gateways remain local pending requests.
Admin login returns an admin-role JWT and never includes the password hash in its response.
Admin login accepts optional `deviceId` and `deviceName` values together and
records successful and failed credential attempts with the request IP address
in `admin_login_logs`. Review logs with `GET /api/admin/login-logs`; it accepts
`search`, `status` (`success` or `failure`), `from`, `to`, `page`, and `limit`.
The log endpoint requires an admin JWT.
`GET /api/admin/dashboard` requires an admin JWT and returns the INR merchant,
payin, payout, wallet, settlement, and commission totals used by the admin
overview. Today and yesterday values use the database's Asia/Kolkata date.

```json
{
  "currency": "INR",
  "merchantOverview": {
    "totalMerchants": 0,
    "activeMerchants": 0
  },
  "payinOverview": {
    "totalPayin": 0,
    "todayPayin": 0,
    "yesterdayPayin": 0
  },
  "payoutOverview": {
    "totalPayout": 0,
    "todayPayout": 0,
    "yesterdayPayout": 0,
    "pendingPayout": 0
  },
  "walletSettlement": {
    "totalWalletBalance": 0,
    "pendingSettlement": 0,
    "todaySettlement": 0,
    "totalSettlement": 0
  },
  "commission": {
    "totalCommission": 0,
    "payinCommission": 0,
    "payoutCommission": 0
  }
}
```

Merchant management endpoints require an admin JWT.
Settlement endpoints require an admin JWT. Settlement amounts are recorded as
payin amount minus charge; filter lists and totals by `search`, `mode`, `status`,
`from`, `to`, `page`, and `limit`. CSV exports are limited to 10,000 rows.
Creating or updating a settlement records administrative settlement details and
does not initiate a bank transfer.
Create a settlement with `POST /api/admin/settlements` using a merchant code,
payin amount, optional charge, and optional mode:

```json
{
  "merchantId": "MCH0001",
  "payinAmount": 500000,
  "charge": 2500,
  "mode": "IMPS",
  "status": "pending"
}
```

The settled amount is calculated as payin amount minus charge. A manual record
created as `settled` must include its settlement date and UTR. Update the status
and settlement metadata with `PATCH /api/admin/settlements/:settlementId/status`;
settling a manual record requires a UTR.

The daily settlement report returns transaction/settlement dates, payin amount,
charge, settled amount, and opening/closing balances. It accepts `search`,
`mode`, `status`, `transactionFrom`, `transactionTo`, `settlementFrom`,
`settlementTo`, `page`, and `limit`. Its balances are derived from the initial
merchant ledger balance and earlier settled records.

Starting with the date the daily-settlement migration is applied, the server
settles successful INR payins from each completed transaction day at 11:00 AM
Asia/Kolkata time. The merchant receives the payin amount after its commission;
each processed merchant/date batch creates one wallet credit and a
`daily_payin` settlement-history entry. Payins are marked settled and linked to
their history record in the admin payin history. Payins that become successful
after a batch are included in a later follow-up batch. The job catches up
eligible days after downtime, but does not backfill dates before activation.
If a payin is refunded after settlement, its wallet credit remains unchanged.
The API process must be running for scheduled settlement; database locking and
unique batch references prevent duplicate credits when multiple API instances
are running.

For local development, seed one sample settlement (shown by both settlement
list APIs) after migrations have run and merchant `MCH0001` exists. The script
is idempotent and requires explicit development opt-in:

```powershell
$env:NODE_ENV = 'development'
$env:ALLOW_SAMPLE_SETTLEMENT_SEED = 'true'
npm run settlement:seed:sample
```

Set `SAMPLE_SETTLEMENT_MERCHANT_CODE` to use another existing merchant. The
sample is a settled ₹5,00,000 payin with ₹2,500 charges and a ₹4,97,500
settled amount dated November 16, 2026. This is demo data, not a real transfer.
Wallet endpoints require an admin JWT. Wallet merchant listings accept the same
search and payin/payout filters as `GET /api/admin/merchants`, and include
opening balance, total credits, and total debits. The listing response also
includes the global wallet totals in its `summary` property. Wallet transaction history
supports `search`, `merchantId`, `type`, `from`, `to`, `page`, and `limit`
filters. Statement downloads accept the same filters and are limited to 10,000
rows per export. Credit/debit entries use the existing ledger validation and
require a unique reference per merchant.
Merchant wallet details are available at
`GET /api/admin/wallet/merchants/:merchantId/summary` and
`GET /api/admin/wallet/merchants/:merchantId/transactions`. The transactions
response includes the same merchant, wallet, and commission summary under
`summary`. The endpoint accepts
`search`, `source` (`payin`, `payout`, `directFund`, or `wallet`), `type`
(`credit`, `debit`, `commission`, or `pending`), `status`, `from`, `to`,
`page`, and `limit`. Transaction opening/closing balances are populated only
when the transaction has a matching wallet-ledger posting; payin/payout records
that have not changed the wallet balance return `null` for those fields.

## Payin requests

`GET /api/payin/docs/page` serves the public HTML payin documentation.
Viewing the documentation does not require authentication; calling the payin
APIs described on the page still requires merchant authentication.

`GET /api/payin/docs` requires merchant authentication and returns `apis` with
`method`, `endpointUrl`, `requestPayload`, `response`, and `errorMessages`.

Create a payin request with `POST /api/payin/request`. It requires merchant
authentication and payin to be enabled. The request creates a pending
transaction record. Selecting an enabled `TRUSTPAY24` gateway account also
creates a payin with TrustPay24 and includes its response in `gatewayResponse`.
Other gateway accounts continue to create local pending records only.
When `gatewayAccountId` is omitted, the API selects the next enabled assigned
payin gateway using round-robin order. Supplying an ID keeps explicit gateway
selection for backward compatibility.

```http
POST /api/payin/request
Authorization: Bearer <merchant-token>
Content-Type: application/json

{
  "reference": "PAY-10001",
  "orderId": "ORDER-10001",
  "amount": 2500.00,
  "currency": "INR",
  "method": "UPI",
  "payer": { "name": "Asha Kumar", "phone": "9876543210" },
  "returnUrl": "https://shop.example/orders/10001",
  "expiresInSec": 900,
  "narration": "Order 10001"
}
```

For TrustPay24, create an enabled gateway account with code `TRUSTPAY24`,
direction `payin` (or `both`), and payment method `UPI`. Configure
`TRUSTPAY24_API_KEY` and `TRUSTPAY24_API_SECRET` in the backend process
environment (or its local, untracked `.env` file); do not commit the values.
These environment variables are shared by all TrustPay24 gateway accounts.
TrustPay24 credentials are not stored in the gateway account.

```json
{
  "providerName": "TrustPay24",
  "code": "TRUSTPAY24",
  "direction": "payin",
  "paymentMethods": ["UPI"],
  "chargePercent": 0,
  "status": "enabled"
}
```

Send this to `POST /api/admin/gateways` as an admin. The
payin request must use INR, include payer details, and use an HTTPS `returnUrl`.
TrustPay24 receives generated customer name, email, and phone values rather than
the supplied payer details. The original customer values and generated gateway
values are stored separately with the payment.
The response contains the created payment record, its `pending` status, and the
provider's `gatewayResponse` (including any checkout URL returned by the
provider), plus a `checkoutUrl` for UltraPay's hosted checkout page. Open that
URL to show the provider UPI QR, exact payable amount, UPI-app link, expiry,
and payment status. Set `PUBLIC_BASE_URL` to the public HTTPS origin of this
API when it is behind a reverse proxy; otherwise the request host is used to
build the URL. The checkout link is a signed, read-only capability and expires
with the TrustPay checkout (up to 24 hours if the provider omits an expiry).
The page polls the saved payment status; it does not independently verify UPI
transfers. On success it redirects the customer to the HTTPS `returnUrl` from
the payin request. The browser only sees success after the payment status has
been updated from a verified TrustPay result.

Configure TrustPay24 to send payment events to
`POST https://<your-api-host>/api/webhooks/trustpay24`. Set
`TRUSTPAY24_WEBHOOK_SECRET` in the API environment to the shared webhook secret.
Send the JSON request body with an `X-TrustPay24-Signature` header containing
the lowercase or uppercase hex HMAC-SHA256 digest of the exact raw request body
(the `sha256=<hex>` form is also accepted). The callback accepts this payload:

```json
{
  "reference": "merchant-order-123",
  "paymentId": "provider-payment-456",
  "status": "succeeded"
}
```

`paymentId` is optional. Supported statuses are `pending`, `processing`,
`created`, `success`, `succeeded`, `paid`, `completed`, `failed`, `declined`,
`cancelled`, `canceled`, and `refunded`. Duplicate callbacks are safe; only
pending payments can transition to succeeded or failed, and succeeded payments
can transition to refunded. Configure the provider to use the exact callback
signature and payload contract above.

### Hosted user payin

```http
POST /api/user-payin
X-Merchant-Id: MCH0001
```

Any user can create a checkout using only the public `X-Merchant-Id` header.
Payins must be enabled. The JSON body is optional: if `amount` is omitted, the
merchant must have a positive `payin_min_amount` configured and that minimum
is used. If customer details or a return URL are omitted, the backend supplies
generic payer details and an API-hosted HTTPS return URL. The order ID and
reference are generated by the backend. The API selects the gateway account
and method from the merchant's database assignment. An admin must assign an
enabled `TRUSTPAY24` payin account with `UPI` enabled before use. Set
`PUBLIC_BASE_URL` to the public HTTPS origin of this API.

You may optionally provide transaction details:

```json
{
  "amount": 50,
  "customer": {
    "name": "Asha Kumar",
    "phone": "+916306206322",
    "email": "asha@example.com"
  },
  "returnUrl": "https://shop.example/payments/return"
}
```

Customer phone numbers must be a 10-digit Indian mobile number starting with
6-9, optionally prefixed with `+91`.

#### Hosted pay-in test page

Open `https://your-api-domain/api/user-payin/test/MCH0001`, replacing
`MCH0001` with the merchant code. The page loads the merchant's public name,
enabled payment method, and configured amount limits; it has only an amount
input. Creating a pay-in sends that amount and merchant code to the same
`POST /api/user-payin` flow. The backend generates the other transaction
details and returns a hosted checkout link. The merchant must be active, have
pay-ins enabled, and have an enabled TrustPay24 UPI gateway assignment.

The response contains the generated reference and hosted `paymentUrl`, along
with the generated order ID, selected gateway account and method, amount,
status, expiry, and generated customer details. Redirect the user to
`paymentUrl`. The API sets checkout expiry to 900 seconds and uses the
generated reference as the payment narration. The return URL
`GET /api/user-payin/return` displays a generic completion message; it does not
verify the payment.

Existing server-to-server callers may continue to send
`X-Merchant-Id` and `X-Merchant-Token` with the previous JSON body containing
`amount`, `customer` (`name`, a 10-digit Indian mobile number starting with
6-9, optionally prefixed with `+91`, and optional `email`), and HTTPS `returnUrl`.
`description` remains optional. The token-authenticated request behavior
remains unchanged.

Admins can read or replace a merchant's payin gateway assignments with
`GET /api/admin/merchants/:merchantId/payin-gateway` and
`PATCH /api/admin/merchants/:merchantId/payin-gateway`. These routes require an
admin JWT. Send `gatewayAccountIds` as an ordered array of up to 20 unique,
enabled payin gateway IDs. A TrustPay24 gateway must also have UPI enabled.
Send an empty array to clear all assignments. The legacy `gatewayAccountId`
number or `null` is also accepted for single assignment or clearing.
Assignments are stored per merchant and flow. Hosted user payins rotate across
assigned TrustPay24 gateways; payin requests without `gatewayAccountId` rotate
across all assigned enabled payin gateways. Requests that supply a gateway ID
continue using that explicitly selected account.
Each successful assignment change is recorded with previous and new gateway
IDs, the acting admin, and the assignment date/time. Read the paginated history from
`GET /api/admin/merchants/:merchantId/payin-gateway/logs`; it accepts `page`
(default `1`) and `limit` (default `20`, maximum `100`). For example:

```http
PATCH /api/admin/merchants/MRC_0123456789ABCDEF01234567/payin-gateway
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "gatewayAccountIds": [1, 3]
}
```

Payout gateways are assigned independently from payin gateways using
`GET /api/admin/merchants/:merchantId/payout-gateway` and
`PATCH /api/admin/merchants/:merchantId/payout-gateway`. The assigned account
IDs must refer to enabled accounts configured for `payout` or `both`. Send an
ordered `gatewayAccountIds` array (up to 20 unique IDs); an empty array clears
the assignment. The legacy `gatewayAccountId` number or `null` remains
supported for one gateway or clearing. Dedicated payout API requests rotate
through assigned enabled payout gateways in order; provider errors do not
automatically retry a payment against another provider. Changes are recorded
and can be read from
`GET /api/admin/merchants/:merchantId/payout-gateway/logs`. Merchant detail
responses include `payinGatewayAccountIds` and `payoutGatewayAccountIds` along
with the legacy primary-ID fields.
Apply the schema changes with `npm run migrate` before using gateway lists or
assigning multiple gateways.

The assignment endpoints return the full ordered gateway list and preserve
`gateway` as an alias for the first item for older clients:

```json
{
  "merchantId": "MRC_0123456789ABCDEF01234567",
  "gatewayAccountIds": [1, 3],
  "gateways": [
    {
      "id": 1,
      "providerName": "TrustPay24",
      "code": "TRUSTPAY24",
      "direction": "payin",
      "paymentMethods": ["UPI"],
      "status": "enabled"
    },
    {
      "id": 3,
      "providerName": "Second payin provider",
      "code": "SECOND_PROVIDER",
      "direction": "payin",
      "paymentMethods": [],
      "status": "enabled"
    }
  ],
  "gateway": {
    "id": 1,
    "providerName": "TrustPay24",
    "code": "TRUSTPAY24",
    "direction": "payin",
    "paymentMethods": ["UPI"],
    "status": "enabled"
  }
}
```

The payout assignment endpoint uses the same response shape, with each
gateway's payout-capable direction (for example, `payout` or `both`).

The log endpoint returns newest events first, with `assignedAt` shown in
Asia/Kolkata time:

```json
{
  "logs": [
    {
      "id": 13,
      "merchantId": "MRC_0123456789ABCDEF01234567",
      "previousGatewayAccountId": null,
      "gatewayAccountId": 1,
      "adminId": 2,
      "adminName": "Admin User",
      "assignedAt": "2026-12-03T15:15:00+05:30"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

The user payin response continues to include the assigned gateway ID and UPI
method:

```json
{
  "payment": {
    "reference": "PAY-MIW3K8Q0-8A13E7F5C2D49B06",
    "orderId": "ORD-MIW3K8Q0-8A13E7F5C2D49B06",
    "paymentId": "dd61337b-04e0-4bfb-b497-ae568a289122",
    "gatewayAccountId": 1,
    "method": "UPI",
    "amount": 500,
    "currency": "INR",
    "status": "pending",
    "paymentUrl": "https://api.example.com/checkout/<signed-token>",
    "expiresAt": "2026-12-03T06:39:46.1569034Z",
    "customer": {
      "name": "Asha Kumar",
      "phone": "9876543210",
      "email": "asha@example.com"
    }
  }
}
```

Use `GET /api/payin/request/:id` to check the status. References must be
unique; amounts must be positive with at most two decimal places. If supplied,
the gateway account must be enabled and configured for payin.
List the merchant's payins with `GET /api/payin/request`. The response contains
filtered dashboard stats (`totalPayin`, `todayPayin`, `successfulPayin`,
`pendingPayin`, `failedPayin`, and `totalCommission`), transactions, pagination,
and active filters. `totalPayin` and `todayPayin` sum succeeded and failed
transactions only; `totalCommission` includes succeeded transactions only.
Merchant payout listing with `GET /api/payouts` returns the
equivalent payout stats (`totalPayout`, `todayPayout`, `successfulPayout`,
`pendingPayout`, `failedPayout`, and `totalCommission`).

Create a payout with `POST /api/payouts`. For a TrustPay24 payout, supply an
enabled `TRUSTPAY24` gateway account configured for `payout` (or `both`). The
merchant API accepts beneficiary fields individually and sends them in the
nested format required by TrustPay24:

```http
POST /api/payouts
Authorization: Bearer <merchant-token>
Content-Type: application/json

{
  "amount": 2500.00,
  "gatewayAccountId": 1,
  "beneficiaryName": "Asha Kumar",
  "accountNumber": "123456789012",
  "ifsc": "HDFC0001234",
  "narration": "Withdrawal 55012"
}
```

The backend generates a unique `WD-...` reference for each payout and returns it
as both `reference` and `transactionId`. Do not send a `reference` in the
request. The payout uses INR by default and includes the TrustPay24 response as
`gatewayResponse`. A provider payout ID is saved as `paymentId` when returned.
The payout remains pending until its status is updated; gateways other than
TrustPay24 and PayoutPanel continue to create local pending records only.

PayoutPanel can also be selected by creating an enabled gateway account with
code `PAYOUTPANEL` and direction `payout` (or `both`). Configure
`PAYOUTPANEL_API_KEY` and `PAYOUTPANEL_SECRET_KEY` in the backend environment;
these credentials are shared across PayoutPanel gateway accounts and cannot
be stored on an account. Restart the backend after setting them. PayoutPanel
requests must use INR and include `bankName`, `customerEmail`, and `phone` in
addition to the beneficiary fields:

```json
{
  "amount": 10000,
  "gatewayAccountId": 2,
  "beneficiaryName": "Rakesh Verma",
  "bankName": "HDFC Bank",
  "accountNumber": "50100123456789",
  "ifsc": "HDFC0001234",
  "customerEmail": "rakesh@gmail.com",
  "phone": "9900001001",
  "orderId": "ORD001",
  "remark": "Salary Payment"
}
```

The backend sends these details to
`https://root.payoutpanel.com/api/payout/create`, using the generated payout
reference as `order_id` when `orderId` is omitted. The provider response is
returned as `gatewayResponse`; provider credentials and any echoed full bank
account number are removed from that response. The payout remains pending
until its status is updated.

Both list APIs support `search`, `provider`, `status`, `settlement`, `from`,
`to`, `page`, and `limit`. Dates use `YYYY-MM-DD`; `limit` defaults to 20 and
cannot exceed 100. Results and dashboard stats are always scoped to the
authenticated merchant.

Admins can update a payin using
`PATCH /api/admin/payin/transactions/:id/status` with an admin JWT. The request
can include any supported combination of `status` (`pending`, `succeeded`,
`failed`, `refunded`), `settlement` (`pending`, `settled`, `failed`), `utr`,
and `paymentId`. A changed payin creates a merchant notification.

## API rate limits

All endpoints, including `/health`, share a limit of 120 requests per IP
address per 15-minute window. Merchant and admin login endpoints have an
additional shared limit of 10 attempts per IP per 15 minutes. Merchant
registration is limited to 5 requests per IP per hour. CORS `OPTIONS`
preflight requests are excluded.
Requests over a limit receive HTTP `429` with a JSON error and standard
`RateLimit-*` headers.

Express trusts loopback proxies by default. If the reverse proxy that forwards
requests to this app uses another address, set `TRUSTED_PROXY_IPS` to its
comma-separated IP addresses or CIDRs (for example, `127.0.0.1` or
`10.0.0.5,10.0.1.0/24`). Only list proxies controlled by your deployment;
trusting arbitrary forwarded headers can let clients spoof their IP and evade
rate limits.

The default limiter store is in memory for this Node.js process; counters reset
when the process restarts and are not shared across multiple server instances.
Use a shared rate-limit store for multi-instance production deployments.

## Merchant authentication

Merchant sign-in is available at `POST /api/auth/login`. It accepts the email
and password assigned when the merchant account is created:

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "merchant@example.com",
  "password": "<merchant-password>",
  "deviceId": "client-generated-stable-id",
  "deviceName": "Chrome on Windows"
}
```

On success, the response contains a seven-day merchant-role bearer token and a
safe merchant profile (never a password hash):

```json
{
  "token": "<merchant-jwt>",
  "tokenType": "Bearer",
  "expiresIn": "7d",
  "merchant": {
    "id": 123,
    "merchantId": "MRC_0123456789ABCDEF01234567",
    "name": "Example Merchant",
    "email": "merchant@example.com",
    "mobile": "+919999999999",
    "companyName": "Example Trading",
    "status": "active",
    "payinEnabled": true,
    "payoutEnabled": true
  }
}
```

Use the token on merchant-authenticated APIs as
`Authorization: Bearer <merchant-jwt>`. `GET /api/auth/me` requires this
merchant JWT and returns the complete merchant profile, including unmasked
bank account, Aadhaar, and PAN details. It also returns merchant settings,
wallet totals, and timestamps. If configured, it includes the merchant's
`merchantToken` and `payoutApiKey` as readable values; the response is marked
`no-store`. The response also includes `webhookUrl`, `webhookEnabled`, and
`webhookSigningSecret` in plain text when configured, as well as
`payoutWebhookUrl`, `payoutWebhookEnabled`, and `payoutWebhookSigningSecret`.
These credentials are encrypted at rest. `X-Merchant-Id` and
`X-Merchant-Token` cannot be used for this endpoint. Admin tokens are rejected by
merchant-authenticated APIs. Merchant JWTs are issued only for active merchant accounts; invalid
credentials and inactive accounts receive the same `401 Invalid credentials`
response. The profile includes `payinUrl`, formed by appending that merchant's
code to the `MERCHANT_PAYIN_URL` base URL.
Merchant tokens created before migration 034 have only a stored hash and
cannot be recovered; rotate them once after migrating to store an encrypted
copy for the profile response.

Login requests may include a stable client-generated `deviceId` and a
`deviceName` (both are optional, but must be sent together). Successful logins
record these values in `merchant_login_logs`; logins without device metadata
are recorded with `NULL` device fields. The server does not store passwords or
bearer tokens in these logs.

Authenticated merchant password-change requests are recorded in
`merchant_password_change_logs` with the merchant ID, attempt timestamp, and a
success flag. Successful password updates and their audit records are
committed together. Failed attempts are also logged; passwords and failure
details are never stored.

Update the merchant's own profile with `PATCH /api/auth/me`. Only `name`,
`email`, `mobile`, and `companyName` can be changed:

```json
{
  "name": "Example Merchant",
  "mobile": "+919999999999",
  "companyName": "Example Trading"
}
```

Merchants manage their payment webhook destination with these endpoints, which
require the merchant's JWT:

```http
GET /api/auth/webhooks
Authorization: Bearer <merchant-token>
```

This read-only endpoint lists both the payin and payout webhook configurations,
the possible transaction statuses, and a representative payload for each. The
payloads show the fields available for a future notification; webhook delivery
is not implemented yet.

```json
{
  "deliveryImplemented": false,
  "webhooks": [
    {
      "type": "payin",
      "url": "https://merchant.example.com/payment-updates",
      "enabled": true,
      "possibleStatuses": ["pending", "succeeded", "failed", "refunded"],
      "payload": {
        "reference": "PAYIN_REFERENCE",
        "orderId": "ORDER_ID",
        "amount": 100,
        "currency": "INR",
        "status": "succeeded",
        "updatedAt": "2026-01-01T00:00:00.000Z"
      }
    },
    {
      "type": "payout",
      "url": "https://merchant.example.com/payout-updates",
      "enabled": true,
      "possibleStatuses": ["pending", "succeeded", "failed"],
      "payload": {
        "reference": "PAYOUT_REFERENCE",
        "orderId": "ORDER_ID",
        "amount": 100,
        "currency": "INR",
        "status": "succeeded",
        "updatedAt": "2026-01-01T00:00:00.000Z"
      }
    }
  ]
}
```

The existing individual URL endpoints are also available:

```http
GET /api/auth/webhook
Authorization: Bearer <merchant-token>
```

```json
{ "webhookUrl": null }
```

Set or clear the URL with the dedicated `PATCH /api/merchant/webhook` endpoint:

```http
PATCH /api/merchant/webhook
Authorization: Bearer <merchant-token>
Content-Type: application/json

{
  "url": "https://merchant.example.com/payment-updates",
  "enabled": true
}
```

The response includes the saved URL, enabled state, and whether a signing secret
is configured. A secret is generated and returned once when enabling webhooks
for the first time; supply `signingSecret` to rotate it. Secrets are encrypted
at rest and are not returned again unless rotated. Set `enabled` to `false` and
send `"url": null` to disable and clear the URL. URLs must use HTTP or HTTPS and
be at most 2048 characters; provided signing secrets must be 32-256 bytes.

```json
{
  "url": "https://merchant.example.com/payment-updates",
  "enabled": true,
  "signingSecretConfigured": true,
  "signingSecret": "<returned-once>"
}
```

The destination and signing configuration are stored per merchant. Payment
and payout webhook delivery are not implemented yet.

Payout webhook configuration is separate from the payment webhook configuration.
Both endpoints require the merchant's JWT:

```http
GET /api/auth/payout-webhook
Authorization: Bearer <merchant-token>
```

```json
{ "payoutWebhookUrl": null }
```

Set or clear the payout webhook destination with `PATCH /api/merchant/payout-webhook`:

```http
PATCH /api/merchant/payout-webhook
Authorization: Bearer <merchant-token>
Content-Type: application/json

{
  "url": "https://merchant.example.com/payout-updates",
  "enabled": true
}
```

It accepts the same URL and signing-secret validation as the payment webhook
configuration. The signing secret is generated and returned once when first
enabled, can be rotated with `signingSecret`, and is encrypted at rest. The
merchant profile also returns `payoutWebhookUrl`, `payoutWebhookEnabled`, and
`payoutWebhookSigningSecret` in plain text to the authenticated merchant.

Merchants and admins can change their own password using
`PATCH /api/auth/change-password` and `PATCH /api/admin/change-password`,
respectively. Both require authentication and accept `currentPassword` and
`newPassword`:

```json
{
  "currentPassword": "old-password",
  "newPassword": "a-new-password-of-at-least-12-characters"
}
```

The new password must be at least 12 characters and at most 72 UTF-8 bytes;
the current password must be supplied for verification.

## Setup

```bash
npm install
npm run dev
```

The server automatically applies pending database migrations before listening.
`npm run migrate` is also available to apply migrations manually.

Create the first admin after running migrations. Set `ADMIN_NAME`, `ADMIN_EMAIL`,
and `ADMIN_PASSWORD` in the environment (use a password of at least 12 characters),
then run:

```bash
npm run admin:create
```

Sign in with `POST /api/admin/login` and JSON containing `email` and `password`.

### Local test admin

For local development only, create a test admin after starting the app once
(which applies migrations):

```powershell
$env:NODE_ENV = "development"
npm run admin:seed:test
```

Test login:

- Email: `admin@test.ultrapay.local`
- Password: `UltraPay-Test-Admin-2026!`

Then send a `POST` request to `/api/admin/login` with those credentials. Do not
use this test account or password in production.

Configure `.env` before starting the server:

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASS=your_password
DB_NAME=ultrapay
JWT_SECRET=replace-with-a-long-random-secret
MERCHANT_DATA_KEY=replace-with-64-hex-characters
MERCHANT_PAYIN_URL=https://backend.ultrapay247.com/api/user-payin/test
```

Generate `MERCHANT_DATA_KEY` with
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
Keep this key secret and stable: changing it makes previously encrypted bank
account, Aadhaar, and PAN values unreadable.

## Merchant management

Log in as an admin, then send the resulting token as
`Authorization: Bearer <admin-token>`.

Create a merchant with `POST /api/admin/merchants`:

```json
{
  "name": "Example Merchant",
  "mobile": "+919999999999",
  "email": "merchant@example.com",
  "password": "Choose-A-Strong-Password",
  "companyName": "Example Company",
  "bankName": "Example Bank",
  "ifsc": "ABCD0123456",
  "accountNumber": "123456789012",
  "aadhaarCard": "123412341234",
  "panCard": "ABCDE1234F",
  "gstin": "22AAAAA0000A1Z5",
  "payinEnabled": true,
  "payoutEnabled": true,
  "status": "active",
  "payinCommission": 0.5,
  "payoutCommission": 0.5,
  "payinDailyLimit": 100000,
  "payinMinAmount": 100,
  "payinMaxAmount": 25000,
  "payoutDailyLimit": 50000,
  "payoutMinAmount": 500,
  "payoutMaxAmount": 25000,
  "directFundCommissionEnabled": true,
  "directFundCommissionPercent": 1.25
}
```

The merchant's business, bank, and identity fields (`companyName`, `bankName`,
`ifsc`, `accountNumber`, `aadhaarCard`, `panCard`, and `gstin`) are optional when
creating the account. Omit any details that are not available yet; supplied
values are still validated.

The payin and payout daily limits cap the total amount requested per merchant,
per currency, per Kolkata calendar day. Pending and successful requests count
toward the cap; refunded payins also count, while failed requests do not.
Minimum and maximum amounts apply to each individual transaction. Limits are
optional; omit them or pass `null` for no limit. Minimum amounts cannot exceed
maximum amounts. These fields can also be updated through
`PATCH /api/admin/merchants/:merchantId`; merchant list and detail responses
include the configured values.

The `password` field is optional and must be at least 12 characters and no
more than 72 UTF-8 bytes. If supplied, it is stored as a bcrypt hash and is
never returned by the API. If omitted, the API generates a temporary password
and returns it once in the create response; securely share it with the
merchant. In both cases the API generates the merchant ID and API token. The
create response also includes a dedicated `credentials.payoutApiKey`, used with
the merchant ID as `X-Merchant-Code` for payout API requests. The merchant
token is returned only in the create response, stored as a hash, and can be
used on payment requests with `X-Merchant-Id` and `X-Merchant-Token` headers.
The payout key is stored as a hash for authentication and encrypted at rest so
an admin can retrieve it later. The create response is marked `no-store`;
securely share both credentials with the merchant.

`GET /api/admin/merchants` lists merchants without bank or identity numbers.
The list supports pagination and filters: `page` (default `1`), `limit` (default
`20`, maximum `100`), `search` (matches merchant ID, name, email, mobile, and
company name), `status` (`active`, `inactive`, or `suspended`),
`payinEnabled` (`true` or `false`), and `payoutEnabled` (`true` or `false`).
Each merchant record includes `panelUrl`, configured with the
`MERCHANT_PANEL_URL` environment variable or defaulting to
`https://ultra-pay247-merchant.vercel.app`. Passwords are bcrypt-hashed and are
never returned by the list endpoint; a generated temporary password is returned
only once in the create response when no password was supplied.
For example:

```http
GET /api/admin/merchants?search=example&status=active&payinEnabled=true&page=2&limit=10
```

The response contains the merchant records, pagination totals/page flags, and
the applied filters:

```json
{
  "merchants": [],
  "pagination": {
    "page": 2,
    "limit": 10,
    "total": 0,
    "totalPages": 0,
    "hasNextPage": false,
    "hasPreviousPage": false
  },
  "filters": {
    "search": "example",
    "status": "active",
    "payinEnabled": true,
    "payoutEnabled": null
  }
}
```

`GET /api/admin/merchants/:merchantId` returns full details to an admin; bank
account, Aadhaar, and PAN are encrypted in MySQL and require the data key above.
The detail response also includes the masked API token, wallet balance, total
commission, and timestamps. Use `PATCH /api/admin/merchants/:merchantId` to
update profile/configuration fields, `PATCH /status` with `{"status":"suspended"}`
to suspend or `{"status":"active"}` to reactivate, and
`POST /token/reset` to replace the API token. A reset returns the new token once.

Edit only the merchant's business, bank, and tax information with
`PATCH /api/admin/merchants/:merchantId/details`. Send only the fields to
change; supported fields are `mobile`, `companyName`, `bankName`, `ifsc`,
`accountNumber`, `aadhaarCard`, `panCard`, and `gstin`. For example:

```http
PATCH /api/admin/merchants/MRC_0123456789ABCDEF01234567/details
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "companyName": "Updated Example Company",
  "bankName": "Example Bank",
  "ifsc": "ABCD0123456",
  "accountNumber": "123456789012"
}
```

For optional business, bank, and identity fields, send `null` or an empty string
to clear a previously saved value.

The endpoint returns the updated merchant record. Bank and identity values are
encrypted at rest and are returned in the admin response. Unsupported fields
(such as `status`, `name`, or payment settings) are rejected; use the general
merchant update or status endpoint for those fields.

Wallet data is calculated from the immutable `merchant_wallet_ledger`:
`credit` adds to the balance, `debit` subtracts, and `commission` adds to total
commission without changing the balance. For example, append a wallet credit
using `POST /api/admin/merchants/:merchantId/ledger`:

```json
{
  "type": "credit",
  "amount": 25000,
  "reference": "FUND-2026-001",
  "description": "Approved wallet funding"
}
```

Use `"type":"commission"`, `"amount":0`, and a positive `commissionAmount` to
record commission. Ledger references are unique per merchant and debit entries
cannot exceed the current wallet balance.

## Direct fund requests

Merchants can submit a request with `POST /api/direct-fund-requests` and use
the same endpoint with `GET` to view their filtered, paginated request history.
Use `GET /api/direct-fund-requests/:requestId` for a single request. Send the
merchant JWT or `X-Merchant-Id` and `X-Merchant-Token` headers. A receipt is an
optional, already-hosted HTTPS URL; this endpoint does not upload files.

```json
{
  "type": "credit",
  "amount": 25000,
  "description": "Wallet funding",
  "reference": "UTR202611160001",
  "imageUrl": "https://files.example.com/funding-receipt.jpg"
}
```

`type` may be omitted or set to `credit`; `reference` is an alias for `utr`.
`imageUrl` is the image URL for the direct-fund receipt. `receiptUrl` is also
accepted as a backward-compatible alias.
This creates a pending request and does not immediately credit the wallet.

Merchant and admin lists accept `page`, `limit` (maximum `100`), `search`,
`status` (`pending`, `in_process`, `approved`, or `rejected`), and optional
`from`/`to` dates (`YYYY-MM-DD`). The list response includes request counts
across all statuses for the other selected filters, the request records,
pagination metadata, and the applied filters.

Admin endpoints require an admin JWT:

- `GET /api/admin/direct-fund-requests` lists requests and includes dashboard
  counts; it additionally accepts `merchantId`.
- `GET /api/admin/direct-fund-requests/:requestId` returns a request.
- `PATCH /api/admin/direct-fund-requests/:requestId/status` accepts
  `{"status":"in_process"}`, `{"status":"approved"}`, or
  `{"status":"rejected","reviewNote":"..."}`.

Approval atomically credits the full requested amount to the merchant wallet
and records the configured direct-fund commission separately in the wallet
ledger. Configure `directFundCommissionEnabled` and
`directFundCommissionPercent` when creating or updating a merchant. Commission
does not reduce the wallet credit. Requests may transition from `pending` to
`in_process`, `approved`, or `rejected`, and from `in_process` to either final
status; final requests cannot be changed.

Merchant account information is stored in `merchants`; business, bank, tax,
commission, and API credential data is stored in the related
`merchant_details` table. The wallet ledger is a separate append-only financial
record. All three tables track dates in the Asia/Kolkata timezone; merchant
`updatedAt` values change automatically when their corresponding row is updated.

## Disputes

Merchants can raise a dispute for one of their payin transactions with
`POST /api/disputes`. The API verifies that the transaction and order belong to
the authenticated merchant, and only one dispute can be filed for each
transaction. Use `GET /api/disputes/reasons` to retrieve the supported reason
codes and labels.

```json
{
  "transactionId": "TXN893726451",
  "orderId": "ORD738109",
  "amount": 25000,
  "reason": "amount_not_received",
  "description": "The payer was charged but the amount was not received."
}
```

Merchants can list their disputes with `GET /api/disputes` and view a single
dispute with `GET /api/disputes/:disputeId`. Both merchant and admin lists
support `page`, `limit` (maximum `100`), `search` (dispute ID, transaction ID,
or order ID), `status`, `reason`, and optional `from`/`to` dates (`YYYY-MM-DD`).
The list response includes date-range counts for open, under-review, won, and
lost disputes, plus pagination metadata.

Admin endpoints require an admin JWT:

- `GET /api/admin/disputes` lists disputes and dashboard counts.
- `GET /api/admin/disputes/stats?from=2026-11-01&to=2026-11-21` returns counts.
- `GET /api/admin/disputes/:disputeId` returns dispute, merchant, and payment
  details.
- `PATCH /api/admin/disputes/:disputeId/status` accepts
  `{"status":"under_review"}`, `{"status":"won"}`, or `{"status":"lost"}`.
  An optional `reviewNote` can be included.

Disputes can move from `open` to `under_review`, `won`, or `lost`; disputes
under review can move to `won` or `lost`. Final statuses cannot be changed.
The `012_disputes` migration creates the MySQL table and relationships.

## Support tickets

Merchants use their merchant JWT or `X-Merchant-Id` and `X-Merchant-Token`
headers to create and view only their own tickets:

- `POST /api/tickets` creates a ticket.
- `GET /api/tickets?page=1&limit=20&status=open` lists the merchant's tickets.
- `GET /api/tickets/:ticketId` returns its details, merchant information,
  attachments, and conversation.
- `POST /api/tickets/:ticketId/messages` adds a merchant reply.

Ticket creation example:

```json
{
  "subject": "Payout not received",
  "category": "Payout Issue",
  "priority": "high",
  "description": "The payout is marked completed but has not reached the bank.",
  "message": "Please check this payout and let us know the status.",
  "attachments": [
    {
      "fileName": "payout-receipt.pdf",
      "mimeType": "application/pdf",
      "sizeBytes": 433152,
      "url": "https://files.example.com/payout-receipt.pdf"
    }
  ]
}
```

Attachments are metadata references only; files must already be stored at the
provided HTTPS URL or a safe application-relative path. Each request accepts
at most 10 attachment references, up to 25 MiB each. This API does not upload
or serve file bytes.

Admin ticket-management endpoints require an admin JWT:

- `GET /api/admin/tickets` returns status counts and the filtered ticket list.
  It accepts `page`, `limit` (maximum 100),
  `search` (ticket ID, merchant ID/name, or subject), `category`, `priority`,
  `status`, and optional `from`/`to` dates (`YYYY-MM-DD`).
- The list response includes `summary` counts for total, open, in-progress,
  resolved, and closed tickets within the selected date range, along with
  `tickets`, pagination metadata, and the applied filters.
- Example response:

```json
{
  "summary": {
    "from": "2026-11-01",
    "to": "2026-11-16",
    "total": 248,
    "counts": {
      "open": 76,
      "inProgress": 42,
      "resolved": 112,
      "closed": 18
    }
  },
  "tickets": [
    {
      "ticketId": "TKT000248",
      "merchantId": "MCH0001",
      "merchantName": "Alpha Digital Pvt. Ltd.",
      "merchantEmail": "support@example.com",
      "merchantMobile": "+919999999999",
      "subject": "Payout not received",
      "category": "Payout Issue",
      "priority": "high",
      "status": "open",
      "createdAt": "2026-11-16T10:00:00+05:30",
      "updatedAt": "2026-11-16T10:00:00+05:30"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 248,
    "totalPages": 13,
    "hasNextPage": true,
    "hasPreviousPage": false
  },
  "filters": {
    "search": null,
    "category": null,
    "priority": null,
    "status": null,
    "from": "2026-11-01",
    "to": "2026-11-16"
  }
}
```

- `GET /api/admin/tickets/stats?from=2026-11-01&to=2026-11-16` returns total,
  open, in-progress, resolved, and closed counts for the selected date range.
- `GET /api/admin/tickets/:ticketId` returns ticket, merchant, attachment, and
  conversation details.
- `POST /api/admin/tickets/:ticketId/messages` adds an admin reply.
  To attach an image by URL only, include `imageUrl` in the JSON body:

```http
POST /api/admin/tickets/TKT000245/messages
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "message": "We found the issue. Please see the screenshot.",
  "imageUrl": "https://files.example.com/ticket-screenshot.png"
}
```

  `imageUrl` must be an HTTPS URL. The API stores the URL as attachment
  metadata; it does not upload, fetch, or store the image file itself.
- `PATCH /api/admin/tickets/:ticketId/status` changes status to `open`,
  `in_progress`, `resolved`, or `closed`.

Ticket IDs are returned in `TKT000001` format. Priority values are `low`,
`medium`, or `high`; new tickets default to `medium` and `open`. Closed tickets
cannot receive further replies. The migration creates `support_tickets`,
`support_ticket_messages`, and `support_ticket_attachments` automatically at
startup.

## Gateway accounts and settings

Gateway settings APIs require an admin JWT. Use them to add custom gateway
accounts and manage whether each account supports payin, payout, or both:

- `GET /api/admin/gateways` returns separate `payin` and `payout` objects,
  each with its own gateways list and pagination, plus overall dashboard
  counts in `summary`. Filters: `search`, `direction` (`payin`, `payout`, or
  `both`), `status` (`enabled` or `disabled`), `page`, and `limit` (maximum
  100). Accounts configured for `both` appear in both lists.
- `POST /api/admin/gateways` creates a gateway account.
- `GET /api/admin/gateways/:gatewayId` returns account details, including the
  credential values, to an authenticated admin.
- `PATCH /api/admin/gateways/:gatewayId` updates provider details, fees,
  payment methods, or replaces credentials.
- `PATCH /api/admin/gateways/:gatewayId/status` enables or disables an account.

Example list response:

```json
{
  "summary": {
    "totalAccounts": 8,
    "activeAccounts": 5,
    "totalPayin": 6,
    "activePayin": 4,
    "totalPayout": 5,
    "activePayout": 3
  },
  "payin": {
    "total": 6,
    "active": 4,
    "gateways": [
      {
        "id": 1,
        "providerName": "Razorpay",
        "code": "RZP_MAIN",
        "direction": "both",
        "paymentMethods": ["UPI", "Card"],
        "chargePercent": 0.5,
        "status": "enabled",
        "credentialsConfigured": true,
        "credentialKeys": ["keyId", "keySecret"],
        "createdAt": "2026-11-16T14:22:00+05:30",
        "updatedAt": "2026-11-16T14:22:00+05:30"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 6,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPreviousPage": false
    }
  },
  "payout": {
    "total": 5,
    "active": 3,
    "gateways": [],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 5,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPreviousPage": false
    }
  },
  "filters": {
    "search": null,
    "direction": null,
    "status": null
  }
}
```

Create a gateway account:

```http
POST /api/admin/gateways
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "providerName": "Razorpay",
  "code": "RZP_MAIN",
  "direction": "both",
  "paymentMethods": ["UPI", "Card", "Net Banking"],
  "chargePercent": 0.5,
  "credentials": {
    "keyId": "<gateway-key-id>",
    "keySecret": "<gateway-key-secret>",
    "webhookSecret": "<gateway-webhook-secret>"
  },
  "status": "disabled"
}
```

Provider names and credential keys are custom. Credentials must be supplied as
string values, are encrypted at rest using `MERCHANT_DATA_KEY`, and are never
included in the gateway list response. The create, detail, and update
responses return the full credentials to the authenticated admin. Keep
administrator access restricted and protect these responses. New accounts
default to `disabled`. TrustPay24 payin and payout requests use the shared
`TRUSTPAY24_API_KEY` and `TRUSTPAY24_API_SECRET` backend environment variables;
PayoutPanel payout requests use `PAYOUTPANEL_API_KEY` and
`PAYOUTPANEL_SECRET_KEY`; other gateway accounts currently remain settings-only.
Run `npm run migrate` during deployment; it re-encrypts valid legacy JSON
gateway credentials. Unrecoverable values are preserved and logged with the
gateway ID for admin repair; the gateway list marks those accounts with
`credentialsInvalid: true`.

## Payout transactions

Merchants can submit payout requests with `POST /api/payouts`. The merchant
must have payouts enabled. Requests are created with `pending` status. Selecting
an enabled TrustPay24 or PayoutPanel payout gateway submits the request to that
provider; other gateway accounts create a local pending request for manual
processing. Provider maintenance responses are returned as HTTP `503` and
include the provider response in `gateway_response` and its `Retry-After` value
in the HTTP response header when supplied.
Requests may include `payoutType` (`IMPS`, `UPI`, or `SELF`) for dashboard
totals. It remains optional for backward compatibility; requests without a
type and existing payouts appear as uncategorized in the dashboard.

```json
{
  "orderId": "ORDER-10001",
  "payoutType": "IMPS",
  "amount": 2500.00,
  "currency": "INR",
  "beneficiaryName": "Example Recipient",
  "accountNumber": "123456789012",
  "ifsc": "ABCD0123456",
  "customerEmail": "recipient@example.com",
  "description": "Order refund"
}
```

The backend generates a unique payout `reference` and returns it as both
`reference` and `transactionId`; clients should not provide this field.
Beneficiary account numbers are encrypted at rest with `MERCHANT_DATA_KEY`.
Payout responses expose only the last four digits. The merchant can list their
requests with `GET /api/payouts` or retrieve one with `GET /api/payouts/:id`.
The list response includes dashboard stats, filtered transactions, and
pagination metadata.

## Merchant dashboard

`GET /api/dashboard` returns the authenticated merchant's current wallet
balance, payin totals, payout totals by payout type, and today's pending
settlement amount. Optional `from` and `to` query parameters use
`YYYY-MM-DD` and filter total amounts; the cards labeled `today` always use
the current database date. Transaction totals include INR transactions only.
Settlement totals include successful INR payins and payouts created today
whose settlement status is pending.

```http
GET /api/dashboard?from=2026-11-01&to=2026-11-21
Authorization: Bearer <merchant-token>
```

`todayPayin` and `totalPayin` include only payins with status `succeeded`.
`successfulPayin` is an explicit alias of the date-filtered `totalPayin`.

The summary includes `currentAmount`, `todayPendingSettlement`, `todayPayin`,
`totalPayin`, and `successfulPayin`. It also includes `todayImpsPayout`, `totalImpsPayout`,
`todayUpiPayout`, `totalUpiPayout`, `todaySelfPayout`, and `totalSelfPayout`,
plus `todayUncategorizedPayout` and `totalUncategorizedPayout` for payout
requests without a type.

## Merchant withdrawals

Merchant withdrawal APIs require merchant authentication and payout to be
enabled. Send the merchant JWT as `Authorization: Bearer <merchant-token>`.

### Create a withdrawal request

Submit a request with `POST /api/withdrawals`. The amount must be from ₹500
through ₹25,000 and can contain at most two decimal places. Account numbers
must contain 6-20 digits, and IFSC codes must use the standard four letters,
zero, and six alphanumeric characters.

```http
POST /api/withdrawals
Authorization: Bearer <merchant-token>
Content-Type: application/json

{
  "fullName": "Iramna Benkattil",
  "bankName": "Example Bank",
  "accountNumber": "309030211360",
  "ifsc": "RATN0000258",
  "amount": 5000
}
```

A successful request returns HTTP `201`:

```json
{
  "id": "WDR000001",
  "merchantId": "MRC_0123456789ABCDEF01234567",
  "fullName": "Iramna Benkattil",
  "bankName": "Example Bank",
  "accountNumber": "****1360",
  "ifsc": "RATN0000258",
  "amount": 5000,
  "status": "pending",
  "reviewNote": null,
  "reviewedBy": null,
  "reviewedAt": null,
  "createdAt": "2026-11-20T11:20:00+05:30",
  "updatedAt": "2026-11-20T11:20:00+05:30"
}
```

The bank account number is encrypted at rest. Merchant responses show only the
last four digits. No funds are reserved or debited when the request is created.

### List merchant withdrawal requests

```http
GET /api/withdrawals
Authorization: Bearer <merchant-token>
```

The response contains payout stats for the authenticated merchant and requests
ordered by newest first, with a maximum of 100 requests. Stats cover all of the
merchant's withdrawal requests, not only the 100 returned rows. `totalPayout`
and `todayPayout` include pending and approved requests; `successfulPayout`
contains approved requests and `pendingPayout` contains pending requests.
Rejected requests are excluded from payout totals.

```json
{
  "stats": {
    "totalPayout": 5000,
    "todayPayout": 0,
    "pendingPayout": 5000,
    "successfulPayout": 0
  },
  "requests": [
    {
      "id": "WDR000001",
      "fullName": "Iramna Benkattil",
      "bankName": "Example Bank",
      "accountNumber": "****1360",
      "ifsc": "RATN0000258",
      "amount": 5000,
      "status": "pending",
      "reviewNote": null,
      "reviewedBy": null,
      "reviewedAt": null,
      "createdAt": "2026-11-20T11:20:00+05:30",
      "updatedAt": "2026-11-20T11:20:00+05:30"
    }
  ]
}
```

### Get a merchant withdrawal request

```http
GET /api/withdrawals/WDR000001
Authorization: Bearer <merchant-token>
```

The `requestId` can be the formatted ID (`WDR000001`) or the numeric ID
(`1`). Requests that belong to another merchant return HTTP `404`.

### Admin withdrawal list

List and filter withdrawal requests as an admin:

```http
GET /api/admin/withdrawals?status=pending&page=1&limit=20
Authorization: Bearer <admin-token>
```

Supported query parameters:

- `status`: `pending`, `approved`, or `rejected`
- `page`: positive integer; defaults to `1`
- `limit`: positive integer from `1` through `100`; defaults to `20`

The response includes paginated requests, the pagination summary, and applied
status filter:

```json
{
  "requests": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0,
    "hasNextPage": false,
    "hasPreviousPage": false
  },
  "filters": {
    "status": "pending"
  }
}
```

Admin responses include the full encrypted account number in decrypted form
after the admin token is authenticated.

### Approve or reject a withdrawal request

```http
PATCH /api/admin/withdrawals/WDR000001/status
Authorization: Bearer <admin-token>
Content-Type: application/json
```

Approve:

```json
{
  "status": "approved"
}
```

Reject:

```json
{
  "status": "rejected",
  "reviewNote": "Beneficiary details could not be verified"
}
```

The review note is optional for both outcomes and is limited to 255 characters.
Only `status` and `reviewNote` can be submitted. Approval is atomic: it verifies
the merchant wallet balance, debits the ledger, and updates the request. It
returns HTTP `409` if the balance is insufficient or if a reviewed request is
changed to a different status. Approval does not initiate a bank transfer;
processing remains manual.

## Notifications

Notifications are stored per recipient and are available through the merchant
and admin APIs. The application does not push notifications over a live
connection; clients can poll the list endpoint and refresh the unread count.

Merchant submissions create admin notifications for payins, payouts,
withdrawals, direct fund requests, disputes, support tickets, and merchant
replies to support tickets. Admin payin and payout status updates, withdrawal
and direct fund reviews, dispute decisions, ticket status changes, and admin
ticket replies create notifications for the affected merchant.

List the signed-in user's newest notifications:

```http
GET /api/notifications?unreadOnly=true&page=1&limit=20
Authorization: Bearer <merchant-token>
```

Admins use the equivalent endpoint with an admin JWT:

```http
GET /api/admin/notifications?unreadOnly=true&page=1&limit=20
Authorization: Bearer <admin-token>
```

`unreadOnly` accepts `true` or `false` and defaults to `false`. `page` defaults
to `1`; `limit` defaults to `20` and must be from `1` through `100`. The
response includes `notifications`, `unreadCount`, `pagination`, and the applied
filter. Each notification includes its `id`, `category`, `title`, `message`,
optional `resourceType` and `resourceId`, `isRead`, `readAt`, and `createdAt`.
Merchant and admin notification lists are isolated to the authenticated user.

Mark one of your notifications as read:

```http
PATCH /api/notifications/123/read
Authorization: Bearer <merchant-token>
```

Mark all of your notifications as read:

```http
PATCH /api/notifications/read-all
Authorization: Bearer <merchant-token>
```

Use the corresponding `/api/admin/notifications/...` paths and admin JWT for
admin notifications. Attempts to access another recipient's notification
return HTTP `404`.

Admin payout endpoints support:

- `GET /api/admin/payout/stats` for total, today, successful payout, and commission summaries.
- `GET /api/admin/payout/pending` for the pending payout view, including summary
  amounts, transactions, applied filters, and pagination in one response.
  Transactions are limited to `pending` and `processing`; an optional `status`
  filter accepts either value. Summary amounts include pending, in-process,
  failed, and retry-available amounts. Retry available currently counts all
  failed payouts. It supports `search`, `merchantId`, `provider`, `status`,
  `settlement`, `from`, `to`, `page`, and `limit` filters.
- `GET /api/admin/payout/transactions` with `search`, `merchantId`, `provider`,
  `status`, `settlement`, `from`, `to`, `page`, and `limit` filters.
- `GET /api/admin/payout/transactions/:id` for transaction details.
- `PATCH /api/admin/payout/transactions/:id/status` to update `status`
  (`pending`, `succeeded`, `failed`), `settlement` (`pending`, `settled`,
  `failed`), `utr`, or `paymentId`.
- `GET /api/admin/payout/export.csv` to export matching transactions.

## Project architecture

Each API module uses routes, controllers, services, and repositories. Merchant
accounts are stored in `merchants`; admin accounts are stored separately in
`admins`. Tickets, ticket replies, and attachment metadata are stored in
`support_tickets`, `support_ticket_messages`, and
`support_ticket_attachments`. Gateway account configuration is stored in
`payment_gateway_accounts`, and payout requests are stored in
`payout_transactions`. Merchant passwords and admin passwords are stored as bcrypt hashes.
Admins have no public registration endpoint; provision them with the
`admin:create` command.

The admin login token includes `role: "admin"` and cannot be used to access
merchant payment routes.

Example request:

```http
POST /api/admin/login
Content-Type: application/json

{
  "email": "admin@example.com",
  "password": "your-admin-password"
}
```

## Separate payout integration API

Use `POST /api/payouts/request` for server-to-server integrations that
should not change the existing `/api/payouts` authentication contract. This
endpoint uses `X-Merchant-Code` and `X-Payout-Api-Key`; it does not require a
user session, merchant JWT, or `X-Merchant-Token`.

An admin can issue or rotate the dedicated payout key with
`POST /api/admin/merchants/:merchantId/payout-api-key/reset`. The key is also
generated when a merchant is created and returned in that create response.
Payout keys are stored as a hash for authentication and encrypted at rest so an
admin can retrieve them later with
`GET /api/admin/merchants/:merchantId/payout-api-key`. Create, retrieve, and
reset responses are marked `no-store`. Keep the key secret and send it only
from your backend over HTTPS. Keys generated before the encrypted-key migration
only have a stored hash and cannot be revealed; rotate one time after migrating
to save a recoverable encrypted copy.

```http
POST /api/payouts/request
X-Merchant-Code: <merchant-code>
X-Payout-Api-Key: <payout-api-key>
Content-Type: application/json

{
  "amount": 2500.00,
  "beneficiaryName": "Asha Kumar",
  "accountNumber": "123456789012",
  "ifsc": "HDFC0001234",
  "narration": "Withdrawal"
}
```

The payout gateway is resolved using the merchant's existing assigned pay-in
gateway, looked up by `X-Merchant-Code`; callers must not send
`gatewayAccountId`. That gateway must be enabled and configured for payouts.
The request uses the existing payout validation and routing. The backend
generates the payout reference and returns it as both `reference` and
`transactionId`.
Provider failures on either payout endpoint use the project's generic
`{ "error": "..." }` response rather than exposing upstream provider details.
A provider `503` preserves its `Retry-After` header when supplied.

The payout API documentation is available at `GET /api/payouts/docs` using
merchant authentication (`X-Merchant-Id` and `X-Merchant-Token`) instead of
payout API credentials, or as a browser page at `GET /api/payouts/docs/page`.


curl -X POST https://control.trustpay24.online/api/merchant/v1/payins \
  -H "X-Api-Key: $KEY" -H "X-Api-Secret:$SECRET" -H "Content-Type: application/json" \
  -d '{
    "reference": "ORD-10231",
    "amount": 1499.00,
    "method": "UPI",
    "payer": { "name": "Asha Kumar", "phone": "9876543210" },
    "returnUrl": "https://shop.example/orders/10231",
    "expiresInSec": 900,
    "narration": "Order 10231"
  }'