#!/usr/bin/env bash
# Corre no PC (não na VPS). Traz os backups da VPS, confirma que não estão corrompidos
# e avisa se o mais recente tiver mais de 2 dias. Ver deploy/pc/README.md.
set -euo pipefail

VPS="${VPS:-clinica-backups}"                 # alias definido em ~/.ssh/config
DEST="${DEST:-$HOME/backups-clinica}"         # pasta local das cópias
KEEP_DAYS="${KEEP_DAYS:-90}"                  # apaga cópias mais antigas do que isto...
KEEP_MIN="${KEEP_MIN:-14}"                    # ...mas guarda sempre as N mais recentes

umask 077
mkdir -p "$DEST"

aviso() {
    echo "ERRO: $*" >&2
    command -v notify-send >/dev/null && notify-send -u critical "Backups da clínica" "$*" || true
    exit 1
}

# Só os backups diários; ignora temporários, logs e cópias de análise.
# --ignore-existing: uma cópia já guardada no PC nunca é substituída, mesmo que
# alguém altere ou corrompa o ficheiro com o mesmo nome na VPS.
rsync -a --ignore-existing --timeout=60 --include='clinica-*.sql.gz' --exclude='*' "$VPS:/" "$DEST/" \
    || aviso "não foi possível copiar os backups da VPS."

shopt -s nullglob
files=("$DEST"/clinica-*.sql.gz)
(( ${#files[@]} )) || aviso "não há nenhum backup em $DEST."

# Um ficheiro gzip truncado ou corrompido não serve para restaurar.
for f in "${files[@]}"; do
    gzip -t "$f" 2>/dev/null || aviso "backup corrompido: $f"
done

newest=$(ls -1t "$DEST"/clinica-*.sql.gz | head -1)
if [[ -n $(find "$newest" -mtime +2) ]]; then
    aviso "o backup mais recente ($(basename "$newest")) tem mais de 2 dias. Confirma o cron na VPS."
fi

ls -1t "$DEST"/clinica-*.sql.gz | tail -n +"$((KEEP_MIN + 1))" \
    | while read -r f; do [[ -n $(find "$f" -mtime +"$KEEP_DAYS") ]] && rm -f -- "$f"; done

echo "OK: ${#files[@]} backups em $DEST; mais recente: $(basename "$newest")"
