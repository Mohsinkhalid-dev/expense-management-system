#!/usr/bin/env bash
# Runs the app against the embedded local Postgres started by `npx tsx scripts/local-db.ts --seed`.
# Never use these values in production.
set -euo pipefail
cd "$(dirname "$0")/.."
export DATABASE_URL="${DATABASE_URL:-postgres://postgres:postgres@127.0.0.1:5433/ems}"
export LOCAL_DEV_USER_ID="${LOCAL_DEV_USER_ID:-00000000-0000-4000-8000-000000000001}"
export LOCAL_DEV_USER_EMAIL="${LOCAL_DEV_USER_EMAIL:-dev@example.com}"
export LOCAL_DEV_USER_NAME="${LOCAL_DEV_USER_NAME:-Test User}"
export NEXT_PUBLIC_SUPABASE_URL="${NEXT_PUBLIC_SUPABASE_URL:-http://localhost:54321}"
export NEXT_PUBLIC_SUPABASE_ANON_KEY="${NEXT_PUBLIC_SUPABASE_ANON_KEY:-local-dev-anon-key}"
export NEXT_PUBLIC_APP_URL="${NEXT_PUBLIC_APP_URL:-http://localhost:3000}"
exec npx next dev -p "${PORT:-3000}"
