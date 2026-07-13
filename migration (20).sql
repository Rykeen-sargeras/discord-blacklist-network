#!/bin/sh
set -eu

js_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

API_URL_VALUE="$(js_escape "${API_URL:-http://localhost:3001}")"
CAPTCHA_PROVIDER_VALUE="$(js_escape "${CAPTCHA_PROVIDER:-none}")"
CAPTCHA_SITE_KEY_VALUE="$(js_escape "${CAPTCHA_SITE_KEY:-}")"

cat > /usr/share/nginx/html/config.js <<CONFIG
window.__APP_CONFIG__ = {
  API_URL: "${API_URL_VALUE}",
  CAPTCHA_PROVIDER: "${CAPTCHA_PROVIDER_VALUE}",
  CAPTCHA_SITE_KEY: "${CAPTCHA_SITE_KEY_VALUE}"
};
CONFIG

exec nginx -g 'daemon off;'
