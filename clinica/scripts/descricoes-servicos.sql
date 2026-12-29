-- Descrições em falta. Só preenche campos vazios: pode correr mais do que uma vez.
BEGIN;
UPDATE treatments SET description='Compressão de ar suave e ritmada nas pernas, com botas insufláveis, dirigida à retenção de líquidos e às pernas cansadas.' WHERE name='Pressoterapia — 30 min' AND (description IS NULL OR description='');
UPDATE treatments SET description='Compressão de ar suave e ritmada nas pernas, com botas insufláveis, dirigida à retenção de líquidos e às pernas cansadas.' WHERE name='Pressoterapia — 60 min' AND (description IS NULL OR description='');
COMMIT;
