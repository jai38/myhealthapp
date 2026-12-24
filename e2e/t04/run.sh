#!/usr/bin/env bash
# Lane T04 device run (records capture, Records home, Documents with 500 records, reconcile Back). Synthetic dev accounts
# +91 99999 01300 and 01301. Two codes, typed only by e2e/maestro/enter-code.yaml. No picture is taken while a code is entered.
mkdir -p screens
: > screens/results.txt
PKG=com.ayoreni.app.dev
scrub() { if [ -n "${OTP:-}" ]; then sed -e "s/${OTP}/[code]/g"; else cat; fi; }
snap() { # name: a picture (only of the app, never of code entry) and the screen's tree
  bash e2e/scripts/safe-screencap.sh "screens/$1.png" > /dev/null 2>&1
  adb shell uiautomator dump /sdcard/t04s.xml > /dev/null 2>&1
  adb exec-out cat /sdcard/t04s.xml | scrub > "screens/$1.xml"
}
run() { # name, flow, then -e pairs
  local n=$1 f=$2; shift 2
  if timeout 420 maestro test -e OTP="$OTP" "$@" --test-output-dir "screens/m-$n" "e2e/t04/$f" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL; fi
  echo "$n $r" | tee -a screens/results.txt
  scrub < /tmp/flow.log | grep -vi inputText | tail -25 > "screens/$n-log.txt"
  rm -rf "screens/m-$n"
  snap "$n"
}
note() { echo "$*" | tee -a screens/notes.txt; }
tapid() { # taps the centre of the first node with this resource id on the current screen
  adb shell uiautomator dump /sdcard/t04t.xml > /dev/null 2>&1
  local b; b=$(adb exec-out cat /sdcard/t04t.xml | grep -o "resource-id=\"$1\"[^>]*bounds=\"[^\"]*\"" | head -1 | grep -o 'bounds="[^"]*"' | grep -o '[0-9]*' | tr '\n' ' ')
  [ -z "$b" ] && { note "tapid: $1 not on screen"; return 1; }
  set -- $b; adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))
}
mem() { adb shell dumpsys meminfo $PKG | grep -E "TOTAL PSS|TOTAL:" | head -1 | tr -s ' '; }

# Synthetic page pictures for the photo picker.
mkdir -p /tmp/t04pics && python3 -I e2e/t04/png.py /tmp/t04pics 12
adb shell mkdir -p /sdcard/Pictures/t04
for f in /tmp/t04pics/*.png; do adb push "$f" /sdcard/Pictures/t04/ > /dev/null; adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d "file:///sdcard/Pictures/t04/$(basename "$f")" > /dev/null; done
sleep 5

# 1. Lane account A (01300).
run a-signin signin.yaml -e N=9999901300
# REC-266, REC-267: Records home, then each of its four rows.
run rec266-records-home goto.yaml -e TAB=tab-bar-records -e A=- -e B=- -e WAIT=r00-rows
for row in timeline documents conditions measurements; do
  run "rec267-home-before-$row" goto.yaml -e TAB=tab-bar-records -e A=- -e B=- -e WAIT=r00-rows
  tapid "r00-row-$row"; sleep 1; snap "rec267-$row-after-1s"; sleep 3; snap "rec267-$row-after-5s"
done
# REC-001: Add Record from Records, and Upload Record from Today.
run rec001-add-record goto.yaml -e TAB=tab-bar-records -e A=records-add -e B=- -e WAIT=srx01
run rec001-today-upload goto.yaml -e TAB=tab-bar-today -e A=today-quick-upload -e B=- -e WAIT=srx01
# REC-006, 007, 008: 1, 10 and 11 pictures from the photo picker.
for n in 1 10 11; do
  run "pick$n-open" goto.yaml -e TAB=tab-bar-records -e A=records-add -e B=srx01-photos -e WAIT=srx01-photos
  sleep 4
  python3 -I e2e/t04/picker.py "$n" "screens/pick$n" 2>&1 | tee -a screens/notes.txt
  sleep 6; snap "pick$n-result"
  if [ "$n" = 10 ]; then
    # REC-005: the review screen of 10 pages (is there a way to reorder?), then Continue: REC-007 accepted.
    run pick10-review tap2.yaml -e A=srx01-continue -e B=-
    sleep 3; snap pick10-review-screen
  fi
done
# RXR-062: two choices on the reconcile step, then Android Back.
run rxr062-home goto.yaml -e TAB=tab-bar-records -e A=- -e B=- -e WAIT=r00-rows
adb shell am start -a android.intent.action.VIEW -d "ayoreni-dev://reconcile/be60abef-d89a-4040-8d50-dcb04f22b03c" $PKG > /dev/null; sleep 8; snap rxr062-open
run rxr062-choices tap2.yaml -e A=rx4-act-6a48bae8-4d5a-4b6c-81e1-135e9eaf81ac-keep_existing -e B=rx4-act-26ba04f8-38e6-47f6-96fc-9021ef0ef074-keep_existing
adb shell input keyevent 4; sleep 2; snap rxr062-after-back
adb shell input keyevent 4; sleep 2; snap rxr062-after-back-2

# 2. Lane account B (01301): 510 records. REC-299.
run b-signin signin.yaml -e N=9999901301
run rec299-home goto.yaml -e TAB=tab-bar-records -e A=- -e B=- -e WAIT=r00-rows
note "rec299 mem before: $(mem)"
adb shell dumpsys gfxinfo $PKG reset > /dev/null
t0=$(date +%s%3N); tapid r00-row-documents
for i in $(seq 1 40); do adb shell uiautomator dump /sdcard/t04p.xml > /dev/null 2>&1; if adb exec-out cat /sdcard/t04p.xml | grep -q 'resource-id="doc-row-'; then break; fi; done
note "rec299 first rows after about $(( $(date +%s%3N) - t0 )) ms (each look takes about a second)"
snap rec299-first-page
for i in $(seq 1 45); do adb shell input swipe 540 1900 540 500 120; sleep 0.25; done
sleep 2; snap rec299-after-45-swipes
note "rec299 mem after 45 swipes: $(mem)"
adb shell dumpsys gfxinfo $PKG | grep -E "Total frames rendered|Janky frames|50th percentile|90th percentile|95th percentile|99th percentile" | tr -s ' ' | tee -a screens/notes.txt
for i in $(seq 1 60); do adb shell input swipe 540 1900 540 400 80; done
sleep 2; snap rec299-after-105-swipes
note "rec299 mem after 105 swipes: $(mem)"
adb logcat -d -s ReactNativeJS:E AndroidRuntime:E | grep -viE 'otp|passcode|verification code|inputText' | scrub | tail -60 > screens/app-errors.txt
cat screens/results.txt; cat screens/notes.txt
exit 0
