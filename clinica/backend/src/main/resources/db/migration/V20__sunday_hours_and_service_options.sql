-- Domingo 09:00-16:00: só a Juliana trabalha. Sem linha de domingo, as restantes ficam sempre indisponíveis nesse dia.
DELETE FROM availability WHERE day_of_week = 7;
INSERT INTO availability (staff_id, day_of_week, start_time, end_time)
SELECT id, 7, TIME '09:00:00', TIME '16:00:00' FROM staff
 WHERE role = 'STAFF' AND LOWER(name) LIKE '%juliana%';

-- Serviço eliminado no backoffice: desaparece das listas e conserva o histórico das marcações.
ALTER TABLE treatments ADD COLUMN removed BOOLEAN NOT NULL DEFAULT FALSE;

-- Serviços que não ocupam a equipa: basta a clínica estar aberta. A hidromassagem é feita por uma pessoa de fora.
ALTER TABLE treatments ADD COLUMN without_staff BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE treatments ALTER COLUMN staff_id DROP NOT NULL;
UPDATE treatments SET without_staff = TRUE WHERE LOWER(TRIM(name)) = 'ritual hidromassagem';

-- Fotografias novas da clínica para serviços que não tinham ficheiro próprio em /images/servicos.
UPDATE treatments SET image_url = '/images/servicos/reflexologia.webp' WHERE LOWER(TRIM(name)) = 'reflexologia podal';
UPDATE treatments SET image_url = '/images/servicos/drenagem-linfatica.webp' WHERE LOWER(TRIM(name)) = 'drenagem linfática';
UPDATE treatments SET image_url = '/images/servicos/slim-body.webp' WHERE LOWER(TRIM(name)) = 'slim body revolution 360';
