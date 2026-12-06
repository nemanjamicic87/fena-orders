# Architecture

## Implemented locally

```mermaid
flowchart LR
    B[Browser / React] --> W[Nginx web service]
    W -->|/api| A[Express API]
    A --> D[(PostgreSQL)]
    E[Worker: expiry loop] --> D
    N[Worker: email loop] --> D
    N --> L[Simulated email log]
```

The two worker loops run concurrently in one worker process. API and worker share the database, not process memory. Payment and refund are database-backed simulations, not provider calls.

## Proposed production topology (not deployed)

```mermaid
flowchart TD
    C[Clients] --> LB[Load balancer / TLS]
    LB --> A1[Stateless API replica 1]
    LB --> A2[Stateless API replica N]
    A1 --> DB[(Managed PostgreSQL primary)]
    A2 --> DB
    DB --> BK[Backups / recovery]
    X[Expiry worker replicas] --> DB
    Y[Notification worker replicas] --> DB
    Y --> EP[Email provider]
    A1 --> PP[Payment provider]
    A2 --> PP
    PP -->|Verified webhooks| LB
    A1 --> O[Metrics / traces / alerts]
    A2 --> O
    X --> O
    Y --> O
```

Scale stateless APIs and worker workloads independently. Initially retain PostgreSQL as the durable job store; introduce a broker only if measured throughput or isolation needs justify it. Separate expiry and notification deployments in production. Bound connection pools across replicas.

## Critical flows

**Create:** validate request, lock products in stable ID order, recalculate quote, reserve stock and insert order/line snapshots in one transaction. Concurrent buyers cannot reserve the same restricted stock.

**Payment:** lock order, check database deadline, record attempt; on success update status and customer count and insert unique email job in the same transaction. Failed attempts leave the order unpaid. Repeated successful requests do not duplicate effects.

**Expiry:** select due unpaid order with `FOR UPDATE SKIP LOCKED`, release stock, mark expired and increment abandoned count in one transaction. A late payment also enforces expiry without waiting for the worker.

**Email:** select a due unsent job with `FOR UPDATE OF j SKIP LOCKED`. The simulated first failure persists attempt count and next-attempt time. A later attempt logs the confirmation and marks it sent. Restarting the worker does not erase pending jobs. External delivery would be at-least-once, not exactly-once: a crash after provider acceptance but before database commit can cause a duplicate.

**Refund:** lock paid order, release stock and mark refunded atomically. Repeated refund requests return the existing refunded order.

## Production readiness

- Real payments need provider idempotency keys, verified webhooks, reconciliation and a policy for payment/expiry races and asynchronous refunds.
- Real email needs provider idempotency, claim leases or equivalent recovery, timeouts, bounded exponential backoff, terminal failure/dead-letter handling and alerting. Avoid holding database locks during external network calls.
- Add authentication, authorization, rate limits, secrets management, privacy-safe logs, TLS, migrations, backups and recovery drills.
- Monitor API latency/errors, DB lock contention, oldest pending job, retry counts and expiry lag. Add pagination and load tests before scaling.
- Local row-locking supports concurrent workers by design; multi-replica production load and failure recovery have not been benchmarked.
