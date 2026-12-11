#!/usr/bin/env bash
# Installe build/IptvPlayer.wgt sur la TV et lance l'app.
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
: "${TV_IP:?Définissez TV_IP dans .env (IP de la TV)}"
SERIAL="$TV_IP:26101"

[[ -f "$WGT" ]] || { echo "Paquet absent : lancez npm run package" >&2; exit 1; }

"$SDB" connect "$TV_IP"
"$TIZEN" install -s "$SERIAL" -n "$WGT"
"$TIZEN" run -s "$SERIAL" -p "$APP_ID"
