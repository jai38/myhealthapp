#!/usr/bin/env bash
# Lane T03 (medicines, doses and reminders) on the emulator: one sign-in, then each flow on its own; a failure does not
# stop the rest. Synthetic dev data only (lane account +91 99999 09701). Screenshots and notes land in screens/.
mkdir -p screens
: > screens/results.txt
PKG=com.ayoreni.app.dev
note() { echo "$(date -u +%H:%M:%S) $*" | tee -a screens/results.txt; }
flow() {
  local n; n=$(basename "$1" .yaml)
  if timeout "${2:-600}" maestro test -e OTP="$OTP" --test-output-dir "screens/$n" "$1" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL; adb exec-out screencap -p > "screens/$n-failure.png"; adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml | sed "s/${OTP}/[code]/g" > "screens/$n-failure.txt"; fi
  note "$n $r"
  sed "s/${OTP}/[code]/g" /tmp/flow.log | grep -vi inputText > "screens/$n-log.txt"
}
# The app's pending alarms and shown notifications: counts and times only, never a medicine name.
alarms() { adb shell dumpsys alarm | grep -c "$PKG" > "screens/alarms-$1.txt" 2>/dev/null; adb shell dumpsys alarm | grep -E "^\s+(RTC|ELAPSED)[A-Z_]* #|tag=.*$PKG|origWhen|type=.*when=" | grep -B1 -A2 "$PKG" | grep -vi "title\|text" | head -80 >> "screens/alarms-$1.txt" 2>/dev/null; note "alarms $1: $(head -1 "screens/alarms-$1.txt")"; }
air() { adb shell cmd connectivity airplane-mode "$1"; sleep "${2:-4}"; note "airplane-mode $1"; }

flow e2e/t03/00-signin.yaml 900
flow e2e/t03/01-meds.yaml
adb shell settings put system font_scale 1.3
flow e2e/t03/02-large.yaml
adb shell settings put system font_scale 1.0
# 360 x 640 dp for the keyboard checks.
adb shell wm size 1080x1920 && adb shell wm density 480
flow e2e/t03/03-schedule.yaml
flow e2e/t03/04-record.yaml
adb shell wm size 1080x2400 && adb shell wm density 420
alarms before
flow e2e/t03/05a-reminders-off.yaml
alarms off
flow e2e/t03/05b-reminders-on.yaml
alarms on
flow e2e/t03/06-taken.yaml
flow e2e/t03/07-undo.yaml
flow e2e/t03/20-open-taken.yaml
adb shell cmd uimode night yes
flow e2e/t03/08-dark.yaml
adb shell cmd uimode night no
flow e2e/t03/09-notconfirmed.yaml
flow e2e/t03/19-help.yaml
adb shell dumpsys gfxinfo $PKG reset > /dev/null
flow e2e/t03/10-scroll.yaml
adb shell dumpsys gfxinfo $PKG | grep -E "Total frames|Janky frames|percentile|Number (Missed|Slow)|Frame deadline" > screens/gfxinfo-scroll.txt
note "gfx $(tr '\n' ';' < screens/gfxinfo-scroll.txt | cut -c1-300)"

# ---- offline block 1: taken, skip, missed, undo, then reconnect
flow e2e/t03/relaunch.yaml
air enable
flow e2e/t03/11-offline.yaml
flow e2e/t03/12-offline-skip.yaml
flow e2e/t03/13-offline-undo.yaml
air disable 2
flow e2e/t03/14-reconnect.yaml
# ---- offline block 2: kill the app with a queue
air enable
flow e2e/t03/15a-queue.yaml
adb shell am force-stop $PKG; note "app killed"
flow e2e/t03/15b-reopen.yaml
air disable 2
flow e2e/t03/15c-sent.yaml
# ---- offline block 3: flapping network while the queue is sent
air enable
flow e2e/t03/16a-flap.yaml
for i in 1 2 3; do air disable 1; air enable 1; done
air disable 2
flow e2e/t03/16b-after.yaml
# ---- offline block 4: a dose becomes due while offline, then sign-out with a queue
air enable
flow e2e/t03/17-due-offline.yaml 1200
flow e2e/t03/18-signout.yaml
air disable 2
flow e2e/t03/14-reconnect.yaml
adb shell cmd connectivity airplane-mode disable
