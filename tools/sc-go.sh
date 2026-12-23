#!/bin/sh
# sc-go.sh piece "query" out : bake one piece again and look at it
cd "$(dirname "$0")/.."; SC_CACHE=${SC_CACHE:-/tmp} node tools/sc-bake.mjs "$1" && node tools/sc-view.mjs "$2" "$3" | grep -v 404 | head -8
