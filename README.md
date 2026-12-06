# Fena Orders

A local full-stack Orders module built with React, TypeScript, Express and PostgreSQL. Payments, refunds and email delivery are simulated. The application uses fictional seeded customers and products.

## Run locally

Prerequisites: Docker with Compose v2. No external service accounts or API keys are required.

```sh
docker compose up --build -d --wait
```

Open http://localhost:5173. API health: http://localhost:3000/api/health. PostgreSQL is bound to loopback port 5433. The four services are web (Nginx), API, database and worker. The database is initialized on first volume creation; subsequent starts retain data.

```sh
docker compose logs -f worker
docker compose down
```

The default worker configuration deliberately fails the first email attempt and retries after five seconds. To reset the demo database, use `docker compose down -v` **only if you intend to delete all local demo orders and data**, then start again.

## Try the application

| Customer | Country / currency | Coupons |
|---|---|---|
| alice@example.com | GB / GBP | SAVE10 (10% all), TECH15 (15% electronics), OLD20 (expired) |
| sean@example.com | IE / EUR | HOME10 (10% furniture) |

1. Select one Desk, enter Alice's email and SAVE10, and review the order. Expected subtotal £120, discount £12, VAT £21.60, total £129.60.
2. Create the order. Stock is reserved and the ten-minute payment window begins.
3. Simulate a failed payment, then a successful payment. Check worker logs for the retry and confirmation payload.
4. Open order history and issue a full refund. Alternatively, leave a new order unpaid for ten minutes to observe automatic expiration and stock release.

The catalogue also includes an allowed backorder, an unavailable product and a product without an EUR price.

## Implementation

- API validates customer, coupon, currency price, quantities and stock; calculates and snapshots monetary amounts.
- PostgreSQL transactions serialize stock reservations and order state transitions. Successful payment and creation of a durable email job commit together.
- A separate polling worker expires unpaid orders and processes confirmation jobs independently of the browser.
- React provides catalogue, checkout review, order history, details and status-dependent actions.

### API

All paths below are prefixed with `/api`.

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Database connectivity |
| GET | /products | Catalogue |
| POST | /orders/quote | Validate and calculate checkout |
| POST | /orders | Create and reserve |
| GET | /orders | Order history |
| GET | /orders/:id | Order and line details |
| POST | /orders/:id/pay | Simulate payment (`successful`: boolean) |
| POST | /orders/:id/refund | Simulate full refund |

Quote/create accept `email`, optional `couponCode`, and `items` containing `productId` and `quantity`.

## Tests and further reading

See [Testing](docs/TESTING.md) for reproducible commands and verified scenarios, [Technical decisions](docs/DECISIONS.md) for assumptions and limitations, [Architecture](docs/ARCHITECTURE.md) for local and proposed production topology, and [AI usage](docs/AI_USAGE.md) for the development workflow.

This is an assessment implementation, not a production-ready service. Authentication, real providers, deployment and customer/product administration are intentionally outside scope.
