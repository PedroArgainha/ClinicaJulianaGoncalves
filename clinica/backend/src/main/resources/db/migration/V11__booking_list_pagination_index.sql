-- Ordenação paginada por criação e consulta de novas reservas.
create index idx_bookings_created_page on bookings(status, created_at, id);
