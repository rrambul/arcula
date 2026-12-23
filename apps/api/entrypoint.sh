#!/bin/sh
set -e

# A failed migration stops the container: an API running against a schema it
# does not expect can corrupt data. Fix the database (or roll the image back)
# and start again.
# No version check to checkpoint.prisma.io (also set in the Dockerfile; this
# guards an image run with its environment replaced).
export CHECKPOINT_DISABLE=1

echo "Running database migrations..."
/prisma-cli/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma
echo "Migrations complete."

echo "Starting API server..."
exec node dist/main.js
