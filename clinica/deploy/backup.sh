#!/usr/bin/env bash
# Cópia de segurança diária da base de dados. Correr a partir da pasta do projeto.
# Exemplo de cron (todos os dias à meia-noite):
#   0 0 * * * cd /opt/clinica && bash deploy/backup.sh
set -euo pipefail

umask 077
mkdir -p backups
exec 9>backups/.backup.lock
flock -x 9

file="backups/clinica-$(date +%F).sql.gz"
temporary_file=$(mktemp backups/.clinica-XXXXXXXX.sql.gz)
trap 'rm -f -- "$temporary_file"' EXIT

docker compose -f docker-compose.prod.yml exec -T db pg_dump -U clinica clinica | gzip > "$temporary_file"
mv -fT -- "$temporary_file" "$file"
echo "$(date -Is) criado $file ($(du -h "$file" | cut -f1))"

# Mantém as últimas 14 cópias
ls -1t backups/clinica-*.sql.gz | tail -n +15 | xargs -r rm --
