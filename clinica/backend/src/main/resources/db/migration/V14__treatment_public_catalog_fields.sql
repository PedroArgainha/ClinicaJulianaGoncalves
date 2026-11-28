-- Apenas estrutura: não importa nem publica o catálogo preliminar.
alter table treatments add column navigation_category varchar(50);
alter table treatments add column subcategory varchar(20);
alter table treatments add column requires_contact boolean not null default false;
alter table treatments add column catalog_key varchar(200);
create unique index idx_treatments_catalog_key on treatments(catalog_key);
