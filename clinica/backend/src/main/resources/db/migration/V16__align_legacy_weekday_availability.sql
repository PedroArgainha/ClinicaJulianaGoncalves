-- Apenas converter o par exato criado pelo horário-base antigo.
-- Horários personalizados, encerramentos e ausências ficam preservados.
UPDATE availability SET start_time = TIME '10:00:00', end_time = TIME '20:00:00'
WHERE id IN (
 SELECT morning.id FROM availability morning
 WHERE morning.day_of_week BETWEEN 1 AND 5
 AND morning.start_time = TIME '09:00:00' AND morning.end_time = TIME '13:00:00'
 AND EXISTS (SELECT 1 FROM availability afternoon
   WHERE afternoon.staff_id = morning.staff_id AND afternoon.day_of_week = morning.day_of_week
   AND afternoon.start_time = TIME '14:00:00' AND afternoon.end_time = TIME '18:00:00')
 AND (SELECT COUNT(*) FROM availability same_day
   WHERE same_day.staff_id = morning.staff_id AND same_day.day_of_week = morning.day_of_week) = 2
);
DELETE FROM availability WHERE id IN (
 SELECT afternoon.id FROM availability afternoon
 WHERE afternoon.day_of_week BETWEEN 1 AND 5
 AND afternoon.start_time = TIME '14:00:00' AND afternoon.end_time = TIME '18:00:00'
 AND EXISTS (SELECT 1 FROM availability full_day
   WHERE full_day.staff_id = afternoon.staff_id AND full_day.day_of_week = afternoon.day_of_week
   AND full_day.start_time = TIME '10:00:00' AND full_day.end_time = TIME '20:00:00')
 AND (SELECT COUNT(*) FROM availability same_day
   WHERE same_day.staff_id = afternoon.staff_id AND same_day.day_of_week = afternoon.day_of_week) = 2
);
