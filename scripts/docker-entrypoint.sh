#!/bin/sh
set -eu

node /app/scripts/check-production-env.mjs
upload_dir="${UPLOAD_DIR:-/app/storage/uploads}"
cache_dir="${OCR_CACHE_DIR:-/app/storage/tesseract}"
mkdir -p "$upload_dir" "$cache_dir"
if [ "$(id -u)" = "0" ]; then
  chown node:node "$upload_dir" "$cache_dir"
  exec gosu node "$@"
fi
exec "$@"
