#!/usr/bin/env bash
# Lane T02 device pass, run 3: the fresh sign-up scenarios and rechecks. Each flow runs on its own; a failure does not
# stop the rest. Synthetic lane accounts only. Maestro's own debug output (which can hold the code) never reaches screens/.
mkdir -p screens
: > screens/results.txt
here="$(dirname "$0")"
run() { # run <flow> [-e K=V ...]
  local n="$1"; shift; local tag="$n${LABEL:+-$LABEL}"; local out="/tmp/maestro-out/$tag"
  rm -rf "$out"; mkdir -p "$out" "screens/$tag"
  if timeout 600 maestro test -e OTP="$OTP" "$@" --test-output-dir "$out" "e2e/t02/$n.yaml" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL
    bash "$here/../scripts/safe-screencap.sh" "screens/$tag/failure.png"
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml > "screens/$tag/failure-dump.xml"
  fi
  echo "$tag $r $(date -u +%H:%M:%S)" | tee -a screens/results.txt
  grep -E '(COMPLETED|FAILED|WARNED|SKIPPED|Assertion|Warning)' /tmp/flow.log | grep -viE 'input text|inputText' | sed "s/${OTP}/[code]/g" > "screens/$tag/steps.txt"
  find "$out" -path '*takeScreenshot*' -name '*.png' -exec cp {} "screens/$tag/" \;
  find . -maxdepth 1 -name '*.png' -exec mv {} "screens/$tag/" \;
}
air() { adb shell cmd connectivity airplane-mode "$1"; sleep 6; }
size() { adb shell wm size "$1"; adb shell wm density "$2"; adb shell settings put system font_scale "$3"; sleep 4; }
perm() { adb shell dumpsys package com.ayoreni.app.dev | grep -E 'POST_NOTIFICATIONS: granted' > "screens/$1"; adb shell cmd appops get com.ayoreni.app.dev SCHEDULE_EXACT_ALARM >> "screens/$1" 2>&1; }
adb shell cmd uimode night no
adb shell dumpsys package com.ayoreni.app.dev | grep -E 'versionName|versionCode|lastUpdateTime' > screens/version.txt

run 01-fresh-allow; perm permissions-after-allow.txt
run 02-fresh-deny; perm permissions-after-deny.txt
air enable; run 03-offline-after-signout; air disable; sleep 8
run 04-second-person
air enable; run 05-card-offline-second-person; air disable; sleep 8
run 06-today
run 08-family-entry
run 09-discard
run 14-links
run 10-card-snapshot
air enable; run 11-card-offline; air disable; sleep 8
size 1080x1920 480 1.0; LABEL=360 run 12-screens -e P=s360
size 1080x1920 480 1.3; LABEL=360-large run 12-screens -e P=s360-f13
size 1080x2400 420 1.0
exit 0
