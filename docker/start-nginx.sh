#!/bin/sh

set -eu

umask 077

PORT="${PORT:-8080}"

if ! printf '%s\n' "$PORT" | grep -Eq '^[0-9]{1,5}$'; then
    echo "Invalid PORT configuration" >&2

    exit 1
fi

if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
    echo "PORT outside valid range" >&2

    exit 1
fi

if [ -z "${SPAFLOW_API_UPSTREAM:-}" ]; then
    echo "SPAFLOW_API_UPSTREAM is required" >&2

    exit 1
fi

if ! printf '%s\n' "$SPAFLOW_API_UPSTREAM" \
    | grep -Eq '^https://[a-z0-9-]+(\.[a-z0-9-]+)?\.run\.app$'; then

    echo "Invalid SPAFLOW_API_UPSTREAM" >&2

    exit 1
fi

export PORT
export SPAFLOW_API_UPSTREAM

mkdir -p \
    /tmp/client_body \
    /tmp/proxy \
    /tmp/fastcgi \
    /tmp/uwsgi \
    /tmp/scgi

CONFIG_FILE="/tmp/spaflow-nginx.conf"

envsubst '${PORT} ${SPAFLOW_API_UPSTREAM}' \
    < /opt/spaflow/nginx.conf.template \
    > "$CONFIG_FILE"

nginx -t -c "$CONFIG_FILE"

echo "SpaFlow frontend configuration validated"

exec nginx \
    -c "$CONFIG_FILE" \
    -g 'daemon off;'
