#!/usr/bin/env bash
# Lane T01 (sign-in, sign-up, consent) on the 360 dp emulator. Each flow runs on its own; a failure does not stop the rest.
# Airplane mode is switched by adb between flows. Synthetic dev accounts only (+91 99999 004xx).
mkdir -p screens
: > screens/results.txt
air() { adb shell cmd connectivity airplane-mode "$1"; sleep "${2:-8}"; }
# The code must never reach a published file. With the code page on screen nothing is captured, and any picture
# Maestro took by itself for a failed step there is removed. In other dumps short digit-only texts are masked.
on_code_page() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml > /tmp/ui.xml 2>/dev/null; grep -q 'Enter verification code\|s02-box-0\|Enter the code' /tmp/ui.xml; }
scrub() { sed -e "s/${OTP}/[code]/g" | sed -E -e 's/((text|hintText|content-desc)="?)[0-9 ]{1,12}"/\1[digits]"/g'; }
flow() {
  local n="$1"; shift
  if timeout 900 maestro test -e OTP="$OTP" "$@" --test-output-dir "screens/$n" "e2e/t01/$n.yaml" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL; fi
  if on_code_page; then
    echo "code page on screen: nothing captured" > "screens/$n-ui.xml"
    find "screens/$n" -name 'screenshot-*' -delete 2>/dev/null
  else
    [ "$r" = FAIL ] && adb exec-out screencap -p > "screens/$n-failure.png"
    scrub < /tmp/ui.xml > "screens/$n-ui.xml"
  fi
  echo "$n $r $(date -u +%H:%M:%S)" | tee -a screens/results.txt
  scrub < /tmp/flow.log | grep -vi 'inputText' > "screens/$n-log.txt"
}
# A synthetic "prescription" picture for the photo picker (CONS-008).
convert -size 1080x1400 xc:white -fill black -pointsize 44 -annotate +60+140 'Dr Test Clinic (synthetic)' -annotate +60+260 'Patient: Esha Test    Date: 24 Dec 2026' -annotate +60+420 'Rx' -annotate +60+520 '1. Testmed A 500 mg  -  1 tablet twice a day' -annotate +60+620 '   after food, for 5 days' -annotate +60+820 'Dr Test' /tmp/t01-rx.png 2>/dev/null && adb push /tmp/t01-rx.png /sdcard/Pictures/t01-rx.png >/dev/null && adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/t01-rx.png >/dev/null

flow b1-s01
flow b2-s03-a02-kill
flow b2b-replace
flow b3-existing
flow b4-change-number
air enable
flow b5-legal-offline
air disable 20
flow b6-document
flow b7-signout-in
cat screens/results.txt
exit 0
