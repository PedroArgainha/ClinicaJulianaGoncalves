#!/usr/bin/env bash
# Cópia de segurança diária da base de dados. Correr a partir da pasta do projeto.
# Exemplo de cron (todos os dias às 03:30):
#   30 3 * * * cd /opt/clinica && ./deploy/backup.sh >> backups/backup.log 2>&1
set -euo pipefail

mkdir -p backups
FILE="backups/clinica-$(date +%F).sql.gz"

docker compose -f docker-compose.prod.yml exec -T db pg_dump -U clinica clinica | gzip > "$FILE"
echo "$(date -Is) criado $FILE ($(du -h "$FILE" | cut -f1))"

# Mantém as últimas 14 cópias
ls -1t backups/clinica-*.sql.gz | tail -n +15 | xargs -r rm --
