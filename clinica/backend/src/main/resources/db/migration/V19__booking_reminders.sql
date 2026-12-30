-- Momento em que o lembrete deve sair (24 h antes). Fica NULL quando não há lembrete, já saiu ou já não se aplica.
ALTER TABLE bookings ADD COLUMN reminder_due_at TIMESTAMP WITH TIME ZONE;
UPDATE bookings SET reminder_due_at = starts_at - INTERVAL '24' HOUR
 WHERE reminder_requested = TRUE AND status = 'CONFIRMED' AND starts_at > CURRENT_TIMESTAMP + INTERVAL '24' HOUR;
CREATE INDEX idx_bookings_reminder_due ON bookings(reminder_due_at);
