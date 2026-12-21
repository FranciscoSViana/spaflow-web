#!/bin/sh
set -eu

: "${PORT:=8080}"
: "${SPAFLOW_API_UPSTREAM:?Informe SPAFLOW_API_UPSTREAM}"

case "$PORT" in
    ''|*[!0-9]*) echo "PORT invalida" >&2; exit 1 ;;
esac
if [ "$PORT" -lt 1024 ] || [ "$PORT" -gt 65535 ]; then
    echo "PORT deve estar entre 1024 e 65535" >&2
    exit 1
fi

if ! printf '%s\n' "$SPAFLOW_API_UPSTREAM" |
    grep -Eq '^https?://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?$'; then
    echo "SPAFLOW_API_UPSTREAM deve ser uma origem HTTP(S), sem caminho ou credenciais" >&2
    exit 1
fi

# Impede valores com CR/LF e evita injeção de diretivas.
case "$SPAFLOW_API_UPSTREAM" in
    *'
'*) echo "SPAFLOW_API_UPSTREAM invalido" >&2; exit 1 ;;
esac

export PORT SPAFLOW_API_UPSTREAM
envsubst '${PORT} ${SPAFLOW_API_UPSTREAM}' \
    < /opt/spaflow/nginx.conf.template > /tmp/spaflow-nginx.conf

nginx -t -c /tmp/spaflow-nginx.conf
exec nginx -c /tmp/spaflow-nginx.conf -g 'daemon off;'
