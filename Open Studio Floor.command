#!/bin/zsh
set -eu
cd "${0:A:h}"
url=http://127.0.0.1:4178
if [[ "$(/usr/bin/curl --noproxy '*' -sf --max-time 2 "$url/health" || true)" == studio-floor ]]; then
  exec /usr/bin/open "$url/"
fi
exec /usr/bin/python3 studio.py --open
