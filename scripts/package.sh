#!/usr/bin/env bash
# Signe dist/ avec le profil de certificat et produit build/IptvPlayer.wgt.
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
: "${TIZEN_PROFILE:?Définissez TIZEN_PROFILE dans .env (nom du profil de certificat)}"

[[ -f "$ROOT/dist/config.xml" ]] || { echo "dist/ absent : lancez npm run build" >&2; exit 1; }

rm -f "$ROOT"/dist/*.wgt
"$TIZEN" package -t wgt -s "$TIZEN_PROFILE" -- "$ROOT/dist"

mkdir -p "$ROOT/build"
mv "$ROOT"/dist/*.wgt "$WGT"
echo "Paquet prêt : $WGT"
