-- Create tables required by CareForAll
CREATE TABLE IF NOT EXISTS pledges (
  id CHAR(36) PRIMARY KEY,
  campaign_id VARCHAR(255) NOT NULL,
  donor_email VARCHAR(255),
  amount BIGINT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payments (
  id CHAR(36) PRIMARY KEY,
  pledge_id CHAR(36),
  provider_id VARCHAR(255),
  provider_event_id VARCHAR(255),
  status VARCHAR(20),
  amount BIGINT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY provider_event_unique (provider_id, provider_event_id)
);

CREATE TABLE IF NOT EXISTS outbox (
  id CHAR(36) PRIMARY KEY,
  aggregate_type VARCHAR(50),
  aggregate_id CHAR(36),
  event_type VARCHAR(100),
  payload JSON,
  published BOOLEAN DEFAULT FALSE,
  retries INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  published_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS campaign_totals (
  campaign_id VARCHAR(255) PRIMARY KEY,
  total_amount BIGINT DEFAULT 0,
  donations_count INT DEFAULT 0,
  last_updated TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  id CHAR(36) PRIMARY KEY,
  `key` VARCHAR(255) UNIQUE,
  status VARCHAR(20),
  response JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
