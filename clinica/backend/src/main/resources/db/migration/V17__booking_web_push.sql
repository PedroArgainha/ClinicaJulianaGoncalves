CREATE TABLE push_subscriptions (
 id VARCHAR(64) PRIMARY KEY,
 staff_id BIGINT NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
 account_version INTEGER NOT NULL,
 generation VARCHAR(36) NOT NULL,
 endpoint VARCHAR(2048) NOT NULL,
 p256dh VARCHAR(100) NOT NULL,
 auth VARCHAR(50) NOT NULL,
 expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX push_subscriptions_staff_idx ON push_subscriptions(staff_id);
CREATE TABLE push_deliveries (
 id BIGSERIAL PRIMARY KEY,
 subscription_id VARCHAR(64) NOT NULL REFERENCES push_subscriptions(id) ON DELETE CASCADE,
 generation VARCHAR(36) NOT NULL,
 booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt_at TIMESTAMP WITH TIME ZONE NOT NULL,
 expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
 UNIQUE(subscription_id, booking_id)
);
CREATE INDEX push_deliveries_due_idx ON push_deliveries(next_attempt_at);
