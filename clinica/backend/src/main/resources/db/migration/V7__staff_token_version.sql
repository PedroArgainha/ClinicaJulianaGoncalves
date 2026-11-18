-- Revogar sessões de contas desativadas ou com credenciais alteradas sem apagar histórico.
alter table staff add column token_version integer not null default 0;
