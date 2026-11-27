#!/bin/bash
# Runs once on the first node, right after initdb, as the PostgreSQL superuser.
# $1 is a libpq connection string provided by Patroni.
set -euo pipefail

psql "$1" -v ON_ERROR_STOP=1 <<SQL
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE ROLE ${APP_DB_USER} LOGIN PASSWORD '${APP_DB_PASSWORD}';
CREATE DATABASE ${APP_DB_NAME} OWNER ${APP_DB_USER};
\connect ${APP_DB_NAME}
CREATE EXTENSION IF NOT EXISTS pgcrypto;
SET ROLE ${APP_DB_USER};
\i /init/schema.sql
\i /init/seed.sql
SQL
