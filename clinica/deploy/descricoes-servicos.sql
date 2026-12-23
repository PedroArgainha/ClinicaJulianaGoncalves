-- Descrições dos serviços que ainda não tinham descrição (27 serviços).
-- Gerado a partir dos serviços publicados em 2026-12-23. REVER OS TEXTOS ANTES DE APLICAR.
--
-- Só atualiza um serviço se o id E o nome coincidirem e se a descrição ainda estiver vazia.
-- Se algum não coincidir (nome alterado, descrição já preenchida no backoffice), nada é gravado.
--
-- Aplicar na VPS, na pasta do projeto, depois de `sudo bash deploy/backup.sh`:
--   sudo docker compose -f docker-compose.prod.yml exec -T db psql -U clinica -d clinica -v ON_ERROR_STOP=1 < ~/descricoes-servicos.sql

BEGIN;

CREATE TEMP TABLE novas_descricoes (id bigint PRIMARY KEY, name text NOT NULL, description text NOT NULL) ON COMMIT DROP;

INSERT INTO novas_descricoes (id, name, description) VALUES
  (6, 'Tratamento osteoarticular',
       'Abordagem de Medicina Tradicional Chinesa dirigida a dores e rigidez nas articulações, nos músculos e na coluna.'),
  (7, 'Acupuntura',
       'Aplicação de agulhas finas em pontos específicos do corpo, segundo a Medicina Tradicional Chinesa.'),
  (8, 'Massagem terapêutica',
       'Massagem dirigida às zonas de tensão e contratura muscular, ajustada às queixas de cada pessoa.'),
  (9, 'Osteopatia',
       'Técnicas manuais sobre músculos, articulações e coluna, após avaliação das queixas e da postura.'),
  (10, 'Auriculoterapia',
       'Estimulação de pontos da orelha, com agulhas ou sementes, segundo a Medicina Tradicional Chinesa.'),
  (11, 'Mesoterapia osteoarticular homeopática',
       'Pequenas injeções de produtos homeopáticos junto das articulações ou músculos a tratar.'),
  (12, 'Terapia com ventosas',
       'Aplicação de ventosas sobre a pele para mobilizar os tecidos e aliviar a tensão muscular.'),
  (13, 'Moxabustão',
       'Aplicação de calor com artemísia (moxa) junto de pontos de acupuntura.'),
  (14, 'Moxabustão com massagem',
       'Moxabustão com calor de artemísia em pontos de acupuntura, seguida de massagem.'),
  (15, 'Limpeza de pele profunda',
       'Limpeza, esfoliação e extração de impurezas, com máscara e hidratação adequadas ao tipo de pele.'),
  (16, 'Tratamento rejuvenescimento / anti-idade',
       'Tratamento de rosto com ativos e técnicas dirigidos às rugas, à firmeza e à luminosidade da pele.'),
  (17, 'Tratamento acne',
       'Limpeza e tratamento de rosto para pele com acne, com produtos adequados a pele oleosa ou sensível.'),
  (18, 'Tratamento anti-olheiras',
       'Tratamento do contorno dos olhos dirigido a olheiras, bolsas e sinais de cansaço.'),
  (19, 'Radiofrequência rosto — 30 min',
       'Radiofrequência numa zona do rosto, com calor controlado para estimular a firmeza da pele.'),
  (20, 'Radiofrequência rosto — 60 min',
       'Radiofrequência em todo o rosto, com calor controlado para estimular a firmeza da pele.'),
  (21, 'Mesoterapia estética homeopática',
       'Microinjeções de produtos homeopáticos no rosto, para hidratar e revitalizar a pele.'),
  (22, 'Laser díodo LED — mulher — corpo inteiro',
       'Depilação com laser díodo LED de todas as zonas do corpo, numa única sessão.'),
  (23, 'Laser díodo LED — mulher — buço',
       'Depilação com laser díodo LED da zona do buço.'),
  (24, 'Laser díodo LED — mulher — virilha',
       'Depilação com laser díodo LED da virilha.'),
  (25, 'Laser díodo LED — mulher — axila',
       'Depilação com laser díodo LED das axilas.'),
  (26, 'Laser díodo LED — mulher — meia perna + virilha + axila',
       'Depilação com laser díodo LED de meia perna, virilha e axilas, numa única sessão.'),
  (27, 'Laser díodo LED — mulher — axila + virilha',
       'Depilação com laser díodo LED das axilas e da virilha, numa única sessão.'),
  (29, 'Laser díodo LED — mulher — buço + queixo',
       'Depilação com laser díodo LED do buço e do queixo.'),
  (30, 'Laser díodo LED — homem — corpo inteiro',
       'Depilação masculina com laser díodo LED de todas as zonas do corpo, numa única sessão.'),
  (32, 'Laser díodo LED — homem — barba + pescoço',
       'Depilação masculina com laser díodo LED da barba e do pescoço.'),
  (33, 'Laser díodo LED — homem — peito + abdómen + dorso',
       'Depilação masculina com laser díodo LED do peito, do abdómen e do dorso.'),
  (34, 'Laser díodo LED — homem — peito + abdómen + costas + axilas',
       'Depilação masculina com laser díodo LED do peito, do abdómen, das costas e das axilas.');

DO $$
DECLARE
  esperado int := (SELECT count(*) FROM novas_descricoes);
  atualizados int;
BEGIN
  UPDATE treatments t
     SET description = n.description
    FROM novas_descricoes n
   WHERE t.id = n.id
     AND t.name = n.name
     AND coalesce(btrim(t.description), '') = '';
  GET DIAGNOSTICS atualizados = ROW_COUNT;
  IF atualizados <> esperado THEN
    RAISE EXCEPTION 'Esperava atualizar % serviços, mas só % coincidiram. Nada foi gravado.', esperado, atualizados;
  END IF;
  RAISE NOTICE 'Descrições gravadas em % serviços.', atualizados;
END $$;

COMMIT;
