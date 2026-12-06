# AI usage

ChatGPT was used extensively as a development assistant. It generated most of the initial implementation, SQL schema, frontend, API, worker, integration tests, Docker configuration and documentation drafts. The candidate ran the project locally, supplied command output and screenshots, exercised order flows and reported issues for correction. This is not a claim that the implementation was written independently without AI.

## Representative interaction excerpts

The following are paraphrased summaries of the development interactions, not verbatim prompts:

- Build the Orders module with a small local stack and persistent state; prioritize correctness and maintainability over visual polish.
- Use database transactions and row locks to prevent concurrent stock overselling and duplicate payment/refund effects.
- Demonstrate durable email retry by injecting a failure, restarting the worker and verifying eventual processing.
- Correct frontend feedback for failed payments, stale notices and checkout reset.
- Extend the simulated confirmation with recipient, order lines, currency and totals while preserving retry behavior.

## Verification and ownership

The candidate executed the integration suite locally and reported 11 passing tests after the final email change. Manual checkout, payment, refund, expiry and clean Compose startup were also exercised. AI-generated code and documentation still require the candidate's final review before submission, including understanding the concurrency model, pricing assumptions and production tradeoffs. No real customer records or provider credentials are needed for this demo.
