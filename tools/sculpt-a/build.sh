#!/bin/bash
# tools/sculpt-a/build.sh [coarseness, 1 = final] [model ...]: clay (models.cpp) -> stone (tools/baked/models-a.bin, then site/js/stage/baked-a.js)
cd "$(dirname "$0")"; tmp=${SCULPT_TMP:-${TMPDIR:-/tmp}/sculpt-a}; mkdir -p "$tmp"; fast=${1:-1}; shift
g++ -O3 -march=native -ffast-math -fopenmp -w models.cpp -o "$tmp/sculpt" && "$tmp/sculpt" "$tmp" "$fast" "$@" && node pack.mjs "$tmp" ../baked/models-a.bin && node ../pack.mjs
