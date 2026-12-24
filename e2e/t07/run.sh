#!/usr/bin/env bash
# Lane T07 (e2e, 24 Dec 2026): TL-002 and TL-029 on the Android emulator, animations on.
# Signs in once, then records the screen while each Records row is opened, and while the timeline is flung.
# Frames go into contact sheets (20 frames a second) so an overlap of two screens can be seen. Synthetic data only.
mkdir -p screens
: > screens/results.txt
PKG=com.ayoreni.app.dev
if timeout 600 maestro test -e OTP="$OTP" --test-output-dir screens/01-signin e2e/t07/01-signin.yaml > /tmp/flow.log 2>&1; then echo "01-signin ok" | tee -a screens/results.txt; else echo "01-signin FAIL" | tee -a screens/results.txt; adb exec-out screencap -p > screens/01-signin-failure.png; fi
sed "s/${OTP}/[code]/g" /tmp/flow.log | grep -vi inputText > screens/01-signin-log.txt

# Centre of the first node whose text is exactly "$1".
centre() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb exec-out cat /sdcard/ui.xml | python3 -c "
import re,sys
want=sys.argv[1]
for m in re.finditer(r'<node [^>]*>', sys.stdin.read()):
    n=m.group(0)
    if re.search(r'(text|content-desc)=\"'+re.escape(want)+r'[\",]', n):
        b=re.search(r'bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"', n)
        if b:
            x1,y1,x2,y2=map(int,b.groups()); print((x1+x2)//2,(y1+y2)//2); break
" "$1"
}
sheet() { # mp4 -> contact sheets of 40 frames (2 s each), first 6 s
  for part in 0 1 2; do
    ffmpeg -loglevel error -y -ss $((part*2)) -t 2 -i "$1" -vf "fps=20,scale=216:-1,tile=10x4" -frames:v 1 "screens/$2-sheet$part.png" || true
  done
}
open_row() { # label, name
  pos=$(centre "$1")
  if [ -z "$pos" ]; then echo "$2 FAIL (row not found)" | tee -a screens/results.txt; adb exec-out screencap -p > "screens/$2-notfound.png"; return; fi
  adb shell "screenrecord --time-limit 7 --bit-rate 8000000 /sdcard/$2.mp4" &
  rec=$!
  sleep 1.5
  date +%s.%N > "/tmp/$2.tap"
  adb shell input tap $pos
  wait $rec
  adb pull "/sdcard/$2.mp4" "/tmp/$2.mp4" >/dev/null 2>&1
  sheet "/tmp/$2.mp4" "$2"
  adb exec-out screencap -p > "screens/$2-after.png"
  echo "$2 ok (tap at $pos, 1.5 s into the recording)" | tee -a screens/results.txt
  adb shell input keyevent KEYCODE_BACK
  sleep 2.5
}

open_row "Medical Timeline" 20-timeline
open_row "Documents" 21-documents
open_row "Medical Conditions" 22-conditions
open_row "Health Measurements" 23-measurements
# A second pass on the timeline, when everything is warm (the owner's report was on repeat use).
open_row "Medical Timeline" 24-timeline-again

# TL-029: fling the timeline (about 2,000 entries on this account) and read the frame statistics.
pos=$(centre "Medical Timeline")
adb shell input tap $pos
sleep 6
adb exec-out screencap -p > screens/30-timeline-loaded.png
adb shell dumpsys gfxinfo $PKG reset >/dev/null 2>&1
adb shell "screenrecord --time-limit 8 --bit-rate 8000000 /sdcard/fling.mp4" &
rec=$!
sleep 1
for i in 1 2 3 4 5 6; do adb shell input swipe 540 1900 540 500 60; sleep 0.7; done
wait $rec
adb shell dumpsys gfxinfo $PKG | sed -n '1,45p' > screens/30-fling-gfxinfo.txt
adb pull /sdcard/fling.mp4 /tmp/fling.mp4 >/dev/null 2>&1
sheet /tmp/fling.mp4 30-fling
adb exec-out screencap -p > screens/31-timeline-after-fling.png
echo "30-fling ok" | tee -a screens/results.txt
adb logcat -d -t 400 | grep -iE "ANR|FATAL|ReactNativeJS.*(error|warn)" | sed "s/${OTP}/[code]/g" | tail -40 > screens/40-logcat-tail.txt || true
