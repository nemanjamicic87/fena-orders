# Technical decisions and assumptions

## Scope and data

React/Vite, Express/TypeScript, PostgreSQL and a separate polling worker keep the local stack small. Docker Compose runs all four services. No Redis or external providers are required. Seed data is fictional; no authentication or customer/product management is implemented.

## Pricing

Amounts are stored in integer minor units. Product name, unit price, discount and VAT are snapshotted per line; customer email, country, currency and totals are snapshotted on the order. Discount and VAT are rounded per line using `Math.round`, with VAT applied after discount. GB uses 20%, IE 23% standard VAT for this assessment. Currency and country are independent customer attributes. Missing currency prices are rejected. PostgreSQL bigint values may be returned as strings; the UI accepts both strings and numbers. Production should enforce explicit monetary bounds and a consistent serialization contract.

## Customers and coupons

Email matching is case-insensitive. One optional, customer-owned, non-expired coupon is accepted. Codes are case-sensitive. Category-null coupons apply to all lines; category-specific coupons apply only to matching products. A coupon with no eligible lines is rejected. Coupons are assumed reusable; no single-use rule is implemented.

## Stock and order lifecycle

Stock is reserved on creation; negative stock is allowed only for explicitly backorderable products. Product locks are acquired in stable ID order. Expiry and full refund restore stock; refund assumes goods have not been dispatched. Completed count increments on payment, abandoned count on expiry. Refund does not reverse the historical completed count.

```mermaid
stateDiagram-v2
    [*] --> unpaid
    unpaid --> unpaid: Failed payment
    unpaid --> paid: Successful payment before deadline
    unpaid --> expired: Deadline reached
    paid --> refunded: Full refund
```

Database time is authoritative. The UI countdown is informational. A failed attempt does not extend the deadline. Payment and expiry serialize on the order row; repeated successful payment and refund requests are idempotent in their respective final states.

## Background work

A unique email job is inserted in the payment transaction. The worker polls durable rows with `SKIP LOCKED`, so multiple workers can claim distinct jobs. The demo injects a first-attempt failure and retries after five seconds; unexpected exceptions roll back and the loop retries after two seconds. There is no terminal failure state or bounded retry policy yet. Email delivery is a structured log containing fictional recipient and order details, not a real message.

## Tradeoffs and limitations

- Quote is advisory; creation recalculates against current data. No quote version or create-order idempotency key is implemented.
- Order history is unpaginated and unauthenticated by assessment scope.
- The UI polls order status every three seconds while viewing history; transient stale responses are possible. No automated browser tests are included.
- No real fulfillment, payment settlement, partial refunds, tax exemptions or shipping charges.
- SQL initialization is for fresh local volumes, not a production migration system.
- Source formatting is compact in parts; stronger domain types and smaller UI components would improve maintainability.
