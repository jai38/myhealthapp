#!/usr/bin/env bash
# T09 accessibility pass: 360x640 dp, largest text, three-button navigation. Each flow runs on its own; a failure does not stop the rest.
mkdir -p screens
: > screens/results.txt
for f in ${T09_FLOWS:-e2e/t09/[0-9]*.yaml}; do
  n=$(basename "$f" .yaml)
  if timeout 600 maestro test -e OTP="$OTP" --test-output-dir "screens/$n" "$f" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL; adb exec-out screencap -p > "screens/$n-failure.png"; adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml | sed "s/${OTP}/[code]/g" > "screens/$n-failure.txt"; fi
  echo "$n $r" | tee -a screens/results.txt
  sed "s/${OTP}/[code]/g" /tmp/flow.log | grep -vi inputText > "screens/$n-log.txt"
done
