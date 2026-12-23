-- Serviços da tabela de tratamentos corporais e Bronzeamento Natural.
-- Pode ser executado novamente: não duplica serviços nem substitui valores editados no backoffice.
-- Aplicar na VPS após backup:
-- sudo docker compose -f docker-compose.prod.yml exec -T db psql -U clinica -d clinica -v ON_ERROR_STOP=1 < deploy/novos-servicos-corporais.sql

BEGIN;

LOCK TABLE treatments, treatment_qualified_staff IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE novos_servicos (
    catalog_key text PRIMARY KEY,
    name text NOT NULL,
    price_cents integer NOT NULL,
    duration_minutes integer NOT NULL,
    navigation_category text NOT NULL,
    category_name text NOT NULL,
    subcategory text
) ON COMMIT DROP;

INSERT INTO novos_servicos VALUES
    ('estetica-avancada-corpo-pressoterapia-30-min', 'Pressoterapia — 30 min', 1500, 30, 'estetica-avancada', 'Estética Avançada', 'corpo'),
    ('estetica-avancada-corpo-pressoterapia-60-min', 'Pressoterapia — 60 min', 2500, 60, 'estetica-avancada', 'Estética Avançada', 'corpo'),
    ('estetica-avancada-corpo-body-sculpt-ems', 'Body Sculpt EMS — por zona', 1250, 30, 'estetica-avancada', 'Estética Avançada', 'corpo'),
    ('estetica-avancada-corpo-mesoterapia-homeopatica', 'Mesoterapia estética homeopática — corpo', 4000, 20, 'estetica-avancada', 'Estética Avançada', 'corpo'),
    ('estetica-avancada-corpo-drenagem-linfatica-por-zona', 'Drenagem linfática — por zona', 4000, 30, 'estetica-avancada', 'Estética Avançada', 'corpo'),
    ('bronzeamento-natural-sunbiotan', 'Sunbiotan — Bronzeamento Natural', 4000, 30, 'bronzeamento-natural', 'Bronzeamento Natural', NULL);

-- Reutilizar as habilitações do catálogo existente de estética avançada.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM treatments t
        JOIN treatment_qualified_staff q ON q.treatment_id = t.id
        WHERE t.catalog_key = 'estetica-avancada-mesoterapia-estetica-homeopatica'
    ) THEN
        RAISE EXCEPTION 'Não foi encontrado o serviço de referência com colaboradoras habilitadas.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM novos_servicos n
        WHERE NOT EXISTS (SELECT 1 FROM categories c WHERE c.name = n.category_name)
    ) THEN
        RAISE EXCEPTION 'Há categorias em falta no catálogo.';
    END IF;
END $$;

WITH reference AS (
    SELECT id, staff_id FROM treatments
    WHERE catalog_key = 'estetica-avancada-mesoterapia-estetica-homeopatica'
), inserted AS (
    INSERT INTO treatments (
        name, price_cents, duration_minutes, active, staff_id, category_id,
        navigation_category, subcategory, requires_contact, catalog_key
    )
    SELECT n.name, n.price_cents, n.duration_minutes, true, r.staff_id,
           c.id, n.navigation_category, n.subcategory, false, n.catalog_key
    FROM novos_servicos n
    CROSS JOIN reference r
    JOIN categories c ON c.name = n.category_name
    WHERE NOT EXISTS (
        SELECT 1 FROM treatments t
        WHERE t.catalog_key = n.catalog_key OR lower(t.name) = lower(n.name)
    )
    ON CONFLICT (catalog_key) DO NOTHING
    RETURNING id
)
INSERT INTO treatment_qualified_staff (treatment_id, staff_id)
SELECT i.id, q.staff_id
FROM inserted i
CROSS JOIN reference r
JOIN treatment_qualified_staff q ON q.treatment_id = r.id
ON CONFLICT DO NOTHING;

SELECT t.id, t.name, t.price_cents, t.duration_minutes, t.navigation_category
FROM treatments t
JOIN novos_servicos n ON t.catalog_key = n.catalog_key
ORDER BY t.navigation_category, t.name;

COMMIT;
