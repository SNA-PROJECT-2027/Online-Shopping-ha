#!/bin/sh
# Builds the auth file and the read-only alias from environment variables, then starts PgBouncer.
set -eu
: "${APP_DB_USER:?}" "${APP_DB_PASSWORD:?}" "${APP_DB_NAME:?}"

printf '"%s" "%s"\n' "$APP_DB_USER" "$APP_DB_PASSWORD" > /tmp/userlist.txt

# Copy the config and add the read-only alias (<db>_ro -> replica port 5001).
cp /etc/pgbouncer/pgbouncer.ini /tmp/pgbouncer.ini
sed -i "/^\* = /a ${APP_DB_NAME}_ro = host=haproxy-db port=5001 dbname=${APP_DB_NAME}" /tmp/pgbouncer.ini

exec pgbouncer /tmp/pgbouncer.ini
