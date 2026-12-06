# Testing

## Run integration tests

Prerequisites: Docker Compose, Node.js 22 and npm. From the repository root:

```sh
docker compose -f compose.test.yaml up -d --wait
cd apps/api
npm ci
npm run check
node --test tests/integration.mjs
cd ../..
docker compose -f compose.test.yaml down
```

The test database is separate from the demo database, on loopback port 5434, and uses temporary storage. Tests start their own API on port 3001 and worker subprocesses. If a legacy test container occupies 5434, stop that specific container first. Do not delete the main database volume. Start a fresh test database for a clean baseline.

## Verified integration scenarios

The candidate's latest local run after the email payload change reported 11 passed, zero failed, approximately 8.2 seconds.

| Scenario | Assertion |
|---|---|
| UK VAT and general coupon | Total 12960 GBP minor units |
| Ireland VAT and EUR | Total 17220 EUR minor units |
| Category coupon | Discount applies only to eligible product |
| Expired coupon | HTTP 400 |
| Unknown customer | HTTP 404 |
| Insufficient stock | HTTP 409 |
| Missing EUR price | HTTP 400 |
| Invalid quantity | HTTP 400 |
| Backorder allowed | Quote accepted |
| Payment, retry and refund | Reservation, failed attempt, concurrent successful attempts, one successful payment record, persisted retry across worker restart, concurrent refunds, restored stock |
| Concurrent orders | One creation succeeds, one conflicts; accelerated expiry restores stock; late payment rejected |

The expiry test advances timestamps in the test database rather than waiting ten minutes. Email payload was observed in logs; the suite does not assert every payload field.

## Manual verification performed

- UK Desk checkout with SAVE10; failed then successful payment; confirmation retry and full refund.
- Unpaid order expired after ten minutes and stock was restored.
- Fresh Compose project started with healthy API/database, six seeded products and empty order history.

## Final smoke test (run after rebuilding the final image)

```sh
docker compose up --build -d --wait
docker compose ps
curl -fsS http://localhost:3000/api/health
curl -fsS http://localhost:5173/api/products
```

In the browser, verify failed payment appears as an error, retry works, expired orders have no payment actions, and new checkout clears previous notices and coupon. Check worker logs for confirmation details. These final browser checks are not yet recorded as completed.

Additional production tests: real provider failures, duplicate webhooks, crash between provider acceptance and acknowledgement, load tests, direct payment-at-deadline race, and browser automation.
