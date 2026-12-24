#!/usr/bin/env bash
# Lane T06 device pass (measurements, labs, allergies, conditions). One sign-in on the lane account (+91 99999 03301,
# synthetic data only). Each step runs on its own; a failure does not stop the rest. Screenshots are the evidence.
mkdir -p screens
: > screens/results.txt
run() { # run <flow file> <label>
  local f="$1" n="$2"
  if timeout 900 maestro test -e OTP="$OTP" --test-output-dir "screens/$n" "$f" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL
    adb exec-out screencap -p > "screens/$n-failure.png"
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml | sed "s/${OTP}/[code]/g" | tr '>' '\n' | grep -oE '(text|resource-id|content-desc)="[^"]+"' | sed -E 's/="[0-9 ]{4,12}"/="[digits]"/' > "screens/$n-failure.txt"
  fi
  echo "$n $r" | tee -a screens/results.txt
  sed "s/${OTP}/[code]/g" /tmp/flow.log | grep -vi inputText > "screens/$n-log.txt"
  mkdir -p "screens/$n"; mv ./*.png "screens/$n/" 2>/dev/null
}
size() { adb shell wm size "$1"; adb shell wm density "$2"; adb shell settings put system font_scale "$3"; sleep 4; }
anim() { for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $k "$1"; done; }
# Taps an element by resource id while saving frames, so a slow or overlapping screen change can be seen frame by frame.
frames() { # frames <label> <resource id>
  local label="$1" id="$2"
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null
  local b; b=$(adb shell cat /sdcard/ui.xml | tr -d '\r' | tr '>' '\n' | grep -E "resource-id=\"([^\"]*/)?$id\"" | head -n1 | sed -nE 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/p')
  if [ -z "$b" ]; then echo "frames $label: $id not on screen" | tee -a screens/results.txt; return; fi
  set -- $b; local x=$(( ($1 + $3) / 2 )) y=$(( ($2 + $4) / 2 ))
  mkdir -p "screens/frames-$label"
  ( for i in 01 02 03 04 05 06 07 08 09 10 11 12; do echo "$i $(date +%s%3N)" >> "screens/frames-$label/times.txt"; adb exec-out screencap -p > "screens/frames-$label/$i.png"; done ) &
  sleep 0.6
  echo "tap $(date +%s%3N)" >> "screens/frames-$label/times.txt"
  adb shell input tap "$x" "$y"
  wait
  echo "frames $label saved" | tee -a screens/results.txt
}
adb root >/dev/null 2>&1; sleep 3
adb shell setprop persist.sys.timezone Asia/Kolkata
adb shell cmd uimode night no
adb shell pm grant com.ayoreni.app.dev android.permission.POST_NOTIFICATIONS || true

# 1. Sign in once: the smoke flow's sign-in, on the lane number, without its tab pass.
head -n -4 e2e/maestro/smoke.yaml | sed 's/9999900001/9999903301/' > e2e/maestro/t06-signin.yaml
run e2e/maestro/t06-signin.yaml 01-signin

# 2. Records home -> Medical Conditions and -> Health Measurements, with animations on, frame by frame (ALG-070, MEAS-001).
anim 1
run e2e/t06/02-records-home.yaml 02-records-home
frames conditions r00-row-conditions
run e2e/t06/03-conditions-open.yaml 03-conditions-open
run e2e/t06/02-records-home.yaml 02b-records-home
frames measurements r00-row-measurements
run e2e/t06/04-measurements-open.yaml 04-measurements-open
anim 0

# 3. Add Reading with the keyboard open on a 360 x 640 dp phone (MEAS-119).
size 1080x1920 480 1.0
run e2e/t06/05-add-reading-keyboard.yaml 05-add-reading-keyboard

# 4. Largest text on a 360 dp phone: a lab test screen and an allergy detail (MEAS-138, ALG-026).
size 1080x2400 480 2.0
run e2e/t06/06-lab-largest-text.yaml 06-lab-largest-text
run e2e/t06/07-allergy-largest-text.yaml 07-allergy-largest-text
size 1080x2400 420 1.0
