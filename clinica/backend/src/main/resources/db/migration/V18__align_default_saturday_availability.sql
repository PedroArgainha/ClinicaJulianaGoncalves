-- Completa o horário-base antigo, que omitia o sábado.
-- Só altera horários que correspondem exatamente ao padrão de segunda a sexta.
INSERT INTO availability (staff_id, day_of_week, start_time, end_time)
SELECT staff_id, 6, TIME '09:00:00', TIME '18:00:00'
FROM availability
GROUP BY staff_id
HAVING COUNT(*) = 5
   AND COUNT(DISTINCT day_of_week) = 5
   AND COUNT(CASE WHEN day_of_week BETWEEN 1 AND 5
                   AND start_time = TIME '10:00:00'
                   AND end_time = TIME '20:00:00' THEN 1 END) = 5;
