CREATE DATABASE IF NOT EXISTS careforall CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE careforall;
CREATE TABLE IF NOT EXISTS campaigns (
  id CHAR(36) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  goal BIGINT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS pledges (
  id CHAR(36) PRIMARY KEY,
  campaign_id CHAR(36) NOT NULL,
  user_id CHAR(36) NULL,
  amount BIGINT NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  status VARCHAR(20) NOT NULL,
  external_payment_id VARCHAR(128),
  idempotency_key VARCHAR(128),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_campaign (campaign_id),
  UNIQUE KEY uq_idempotency_key (idempotency_key)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS outbox (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  aggregate_type VARCHAR(64) NOT NULL,
  aggregate_id CHAR(36),
  event_type VARCHAR(64) NOT NULL,
  payload JSON NOT NULL,
  processed TINYINT(1) NOT NULL DEFAULT 0,
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMP NULL
) ENGINE=InnoDB;
CREATE INDEX idx_outbox_processed ON outbox (processed, created_at);
CREATE TABLE IF NOT EXISTS campaign_totals (
  campaign_id CHAR(36) PRIMARY KEY,
  total_raised BIGINT DEFAULT 0,
  total_pledges BIGINT DEFAULT 0,
  last_event_id BIGINT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS webhook_events (
  id CHAR(36) PRIMARY KEY,
  external_event_id VARCHAR(128) NOT NULL,
  payload JSON,
  processed TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_external_event (external_event_id)
) ENGINE=InnoDB;
