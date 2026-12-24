#!/usr/bin/env bash
# Lane T02 device pass. Each flow runs on its own; a failure does not stop the rest. Synthetic lane accounts only.
mkdir -p screens
: > screens/results.txt
run() { # run <flow> [-e K=V ...]
  local n="$1"; shift
  if timeout 540 maestro test -e OTP="$OTP" "$@" --test-output-dir "screens/$n" "e2e/t02/$n.yaml" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL
    adb exec-out screencap -p > "screens/$n${LABEL:+-$LABEL}-failure.png"
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml | sed "s/${OTP}/[code]/g" | tr '>' '\n' | grep -oE '(text|resource-id|content-desc)="[^"]+"' | sed -E 's/="[0-9 ]{4,12}"/="[digits]"/' > "screens/$n${LABEL:+-$LABEL}-failure.txt"
  fi
  echo "$n${LABEL:+ ($LABEL)} $r $(date -u +%H:%M:%S)" | tee -a screens/results.txt
  sed "s/${OTP}/[code]/g" /tmp/flow.log | grep -vi inputText > "screens/$n${LABEL:+-$LABEL}-log.txt"
  # Screenshots land in the working directory: keep them per flow.
  mkdir -p "screens/$n${LABEL:+-$LABEL}"; mv ./*.png "screens/$n${LABEL:+-$LABEL}/" 2>/dev/null
}
air() { adb shell cmd connectivity airplane-mode "$1"; sleep 6; }
size() { adb shell wm size "$1"; adb shell wm density "$2"; adb shell settings put system font_scale "$3"; sleep 4; }
adb root >/dev/null 2>&1; sleep 3
adb shell setprop persist.sys.timezone Asia/Kolkata
adb shell cmd uimode night no

if [ -z "${T02_SKIP_FRESH:-}" ]; then
  run 01-fresh-allow
  adb shell dumpsys package com.ayoreni.app.dev | grep -E 'POST_NOTIFICATIONS: granted' > screens/01-permissions-after-allow.txt
  adb shell cmd appops get com.ayoreni.app.dev SCHEDULE_EXACT_ALARM >> screens/01-permissions-after-allow.txt 2>&1
  run 02-fresh-deny
  adb shell dumpsys package com.ayoreni.app.dev | grep -E 'POST_NOTIFICATIONS: granted' > screens/02-permissions-after-deny.txt
  air enable; run 03-offline-after-signout; air disable; sleep 8
  run 04-second-person
  air enable; run 05-card-offline-second-person; air disable; sleep 8
fi
# The permissions the installed build asks for (PERM-038).
adb shell dumpsys package com.ayoreni.app.dev | sed -n '/requested permissions:/,/install permissions:/p' > screens/requested-permissions.txt
adb shell dumpsys package com.ayoreni.app.dev | grep -E 'versionName|versionCode' > screens/version.txt
run 06-today
run 07-profile-rows
run 08-family-entry
run 09-discard
run 14-links
run 10-card-snapshot
air enable; run 11-card-offline; air disable; sleep 8
# 360 x 640 dp.
size 1080x1920 480 1.0; LABEL=360 run 12-screens -e P=s360
size 1080x1920 480 1.3; LABEL=360-large run 12-screens -e P=s360-f13
size 1080x1920 480 2.0; LABEL=360-largest run 12-screens -e P=s360-f20
# 320 dp wide, normal text.
size 1080x1920 540 1.0; LABEL=320 run 12-screens -e P=s320
size 1080x2400 420 1.0
# Themes: follow the phone (dark), then Light chosen while the phone is dark, then Dark chosen while the phone is light.
adb shell cmd uimode night yes; sleep 3
LABEL=follow-dark run 12-screens -e P=dark-follow
LABEL=light run 13-appearance -e MODE=light -e P=theme-light
adb shell cmd uimode night no; sleep 3
adb shell dumpsys package com.ayoreni.app.dev | grep -E 'POST_NOTIFICATIONS: granted' > screens/permissions-late.txt
LABEL=dark run 13-appearance -e MODE=dark -e P=theme-dark
# Phone zone America/New_York (TODAY-031).
adb shell setprop persist.sys.timezone America/New_York
adb shell am broadcast -a android.intent.action.TIMEZONE_CHANGED >/dev/null 2>&1
sleep 3
adb shell date > screens/zone-date.txt
LABEL=new-york run 15-zone
adb logcat -d -s ReactNativeJS:V | grep -iE 'timeZone=' | sed "s/${OTP}/[code]/g" | tail -5 > screens/zone-requests.txt
adb shell setprop persist.sys.timezone Asia/Kolkata
exit 0
