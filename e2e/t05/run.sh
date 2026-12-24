#!/usr/bin/env bash
# T05: Notifications centre on Android (NOTIF-092 speed and no overlap, NOTIF-093 largest text). A failure of one
# pass does not stop the next. Synthetic dev data only; the sign-in code is scrubbed from every log kept.
mkdir -p screens
: > screens/t05-results.txt
pass() {
  n="$1"; shift
  # Frames straight off the screen while the centre opens, to see the push (NOTIF-092: opaque, no overlap).
  ( for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30; do adb exec-out screencap -p > "screens/t05-$n-frame-$(printf %02d "$i").png"; done ) &
  fr=$!
  if timeout 600 maestro test -e P="t05-$n-" --test-output-dir "screens/t05-$n" e2e/t05/centre.yaml > /tmp/t05.log 2>&1; then r=ok; else r=FAIL; adb exec-out screencap -p > "screens/t05-$n-failure.png"; fi
  kill "$fr" 2>/dev/null; wait "$fr" 2>/dev/null
  echo "$n $r" | tee -a screens/t05-results.txt
  sed "s/${OTP:-no-code-set}/[code]/g" /tmp/t05.log | grep -vi inputText > "screens/t05-$n-log.txt"
}
adb shell settings put system font_scale 1.0
pass normal
adb shell wm density 480
adb shell settings put system font_scale 2.0
pass largest
adb shell settings put system font_scale 1.0
adb shell wm density 420
exit 0
