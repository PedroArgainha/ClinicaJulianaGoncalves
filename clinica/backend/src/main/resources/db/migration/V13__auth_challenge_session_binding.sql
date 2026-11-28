-- Manter a V12 original imutável. A ligação do código à sessão é acrescentada aqui.
-- IF NOT EXISTS também admite bases de desenvolvimento que receberam a coluna antes.
alter table auth_credentials add column if not exists binding_hash varchar(64);
