#!/bin/sh

echo "Running database migrations..."
if /prisma-cli/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma; then
  echo "Migrations complete."
else
  echo "WARNING: Migrations failed, starting server anyway..."
fi

echo "Starting API server..."
exec node dist/main.js
