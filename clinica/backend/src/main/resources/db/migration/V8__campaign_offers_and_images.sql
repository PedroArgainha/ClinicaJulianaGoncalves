-- Evoluir a gestão existente, conservando conteúdos e IDs.
alter table campaigns add column internal_name varchar(160);
update campaigns set internal_name = title where internal_name is null;
alter table campaigns alter column internal_name set not null;

create table campaign_offers (
    campaign_id bigint not null references campaigns(id) on delete cascade,
    offer_order integer not null check (offer_order between 0 and 2),
    treatment_id bigint not null references treatments(id),
    primary key (campaign_id, offer_order),
    unique (campaign_id, treatment_id)
);
-- Os banners anteriores não têm ofertas configuradas. Conservar como rascunhos
-- para completar a publicação, sem tocar em serviços ou reservas.
update campaigns set active = false where active = true;

-- Uma linha estável permite validar publicações concorrentes mesmo sem campanhas.
create table campaign_publication_lock (id integer primary key check (id = 1));
insert into campaign_publication_lock(id) values (1);

-- Imagens carregadas ficam persistidas e incluídas nas cópias de segurança existentes.
create table image_assets (
    id uuid primary key,
    content_type varchar(30) not null,
    data bytea not null,
    created_at timestamp with time zone not null
);
