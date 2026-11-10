-- Migrar dados existentes sem perder informação histórica.
create table treatment_qualified_staff (
 treatment_id bigint not null references treatments(id),
 staff_id bigint not null references staff(id),
 primary key(treatment_id, staff_id)
);
insert into treatment_qualified_staff(treatment_id, staff_id)
 select id, staff_id from treatments where staff_id is not null;
-- Legacy treatment.staff_id permanece preenchido apenas por compatibilidade histórica.
-- Não representa atribuição de marcações novas.
alter table bookings alter column staff_id drop not null;
alter table bookings alter column customer_email drop not null;
alter table bookings add column customer_phone varchar(40);
alter table bookings add column reminder_requested boolean not null default false;
create index idx_bookings_global_overlap on bookings(status, starts_at, ends_at);
