# CareForAll - Architecture (short)

Services:
- gateway: serves frontend, proxies /api/* to internal services.
- pledge: POST /api/pledges -> creates pledge + writes outbox event (transactional).
- payment: POST /api/payments/webhook -> idempotent, publishes outbox events.
- totals: POST /events -> read model updates, GET /api/campaigns/:id/totals
- outbox-worker: polls outbox table and POSTs events to totals /events

DB models:
- pledges (id, campaign_id, donor_email, amount, status, created_at, updated_at)
- payments (id, pledge_id, provider_id, provider_event_id unique, status, amount, created_at)
- outbox (id, aggregate_type, aggregate_id, event_type, payload JSON, published BOOLEAN, retries INT, created_at, published_at)
- campaign_totals (campaign_id, total_amount, donations_count, last_updated)
- idempotency_keys (id, key, status, response JSON, created_at)

Event flows (short):
1. Donor -> Gateway -> POST /api/pledges -> Pledge service writes pledge + outbox row in single DB transaction.
2. Outbox-worker polls outbox -> POST /events -> Totals service updates campaign_totals (incremental).
3. Payment provider -> Gateway -> POST /api/payments/webhook -> Payment service enforces idempotency and monotonic state, writes outbox events.
4. Totals service serves GET /api/campaigns/:id/totals (read model).
