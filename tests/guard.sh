#!/bin/sh
# All six parts of guard.mjs at the same time: sh tests/guard.sh [ref] [--platform=script]
cd "$(dirname "$0")/.." || exit 2; mkdir -p tests/.out; r=0; p=""
# The first version recognized some securities by the names its owner's data had. The invented data has other names since, so the comparison uses the invented data from before (tag old-names)
if git rev-parse -q --verify old-names > /dev/null; then rm -rf tests/.out/old && mkdir -p tests/.out/old && git -c core.autocrlf=false archive old-names tests/fixtures | tar -x -C tests/.out/old && ARNAK_FIXTURES="$(pwd -W 2>/dev/null || pwd)/tests/.out/old/tests/fixtures" && export ARNAK_FIXTURES; fi
for i in 1 2 3 4 5 6; do node tests/guard.mjs "${1:-base}" $2 --part=$i/6 > tests/.out/guard-$i.txt 2>&1 & p="$p $i:$!"; done
for x in $p; do wait "${x#*:}" || r="$r ${x%%:*}"; done
# Six browsers at once can shift the smoothing of a few edge pixels. A part with a difference is compared again by itself, with the same limits, and that answer counts
bad=0; for i in ${r#0}; do cp "tests/.out/guard-$i.txt" "tests/.out/guard-$i-first.txt"; echo "part $i again, alone: $(grep -c '^DIFF' tests/.out/guard-$i-first.txt) differences the first time"; node tests/guard.mjs "${1:-base}" $2 --part=$i/6 > tests/.out/guard-$i.txt 2>&1 || bad=1; done
cat tests/.out/guard-[1-6].txt; exit $bad
