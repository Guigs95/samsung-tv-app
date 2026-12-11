# Configuration commune aux scripts : lit .env et localise les outils Tizen.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -f "$ROOT/.env" ]]; then
  set -a; source "$ROOT/.env"; set +a
fi
TIZEN_STUDIO="${TIZEN_STUDIO:-$HOME/tizen-studio}"
TIZEN="$TIZEN_STUDIO/tools/ide/bin/tizen"
SDB="$TIZEN_STUDIO/tools/sdb"
APP_ID="Gtv7Iptv01.IptvPlayer"
WGT="$ROOT/build/IptvPlayer.wgt"

if [[ ! -x "$TIZEN" ]]; then
  echo "Tizen Studio introuvable : $TIZEN" >&2
  echo "Installez Tizen Studio ou définissez TIZEN_STUDIO dans .env." >&2
  exit 1
fi
