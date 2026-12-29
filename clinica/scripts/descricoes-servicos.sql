-- Descrições em falta. Só preenche campos vazios: pode correr mais do que uma vez.
BEGIN;
UPDATE treatments SET description='Compressão de ar suave e ritmada nas pernas, com botas insufláveis, dirigida à retenção de líquidos e às pernas cansadas.' WHERE name='Pressoterapia — 30 min' AND (description IS NULL OR description='');
UPDATE treatments SET description='Compressão de ar suave e ritmada nas pernas, com botas insufláveis, dirigida à retenção de líquidos e às pernas cansadas.' WHERE name='Pressoterapia — 60 min' AND (description IS NULL OR description='');
UPDATE treatments SET description='Depilação com laser díodo LED de meia perna e do buço, numa única sessão.' WHERE name='Laser díodo LED — mulher — meia perna + buço' AND (description IS NULL OR description='');
UPDATE treatments SET description='Depilação masculina com laser díodo LED da zona da barba.' WHERE name='Laser díodo LED — homem — barba' AND (description IS NULL OR description='');
UPDATE treatments SET description='Estimulação eletromagnética que provoca contrações musculares numa zona do corpo, para trabalhar a tonificação.' WHERE name='Body Sculpt EMS — por zona' AND (description IS NULL OR description='');
UPDATE treatments SET description='Microinjeções de produtos homeopáticos na zona do corpo a tratar.' WHERE name='Mesoterapia estética homeopática — corpo' AND (description IS NULL OR description='');
UPDATE treatments SET description='Movimentos suaves numa zona do corpo, dirigidos à retenção de líquidos.' WHERE name='Drenagem linfática — por zona' AND (description IS NULL OR description='');
UPDATE treatments SET description='Bronzeamento da pele com Sunbiotan, para um tom dourado e uniforme.' WHERE name='Sunbiotan — Bronzeamento Natural' AND (description IS NULL OR description='');
COMMIT;
