#!/usr/bin/env bash
# Lane T08 device run: screen open times (PERF-001..030, 033, 034), a recording of the Records rows with animations on
# (PERF-035) and the offline walk (SYNC-001..027 odd ids, SYNC-034). Synthetic dev accounts +91 99999 04002 and 04000.
# Each flow runs on its own; a failure does not stop the rest. Two sign-ins (two codes).
mkdir -p screens
: > screens/results.txt
: > screens/timing.txt
run() { # name, flow, then -e pairs
  local n=$1 f=$2; shift 2
  if timeout 420 maestro test -e OTP="$OTP" "$@" --test-output-dir "screens/$n" "e2e/t08/$f" > /tmp/flow.log 2>&1; then r=ok; elif [ "$f" = signin.yaml ]; then r=FAIL; else r=FAIL; adb exec-out screencap -p > "screens/$n-failure.png"; adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml | sed "s/${OTP}/[code]/g" | head -c 60000 > "screens/$n-failure.txt"; fi
  echo "$n $r" | tee -a screens/results.txt
  grep -h "T08TIME" /tmp/flow.log | sed "s/.*T08TIME/T08TIME/" >> screens/timing.txt
  grep -rh "T08TIME" ~/.maestro/tests 2>/dev/null | sed "s/.*T08TIME/T08TIME(log)/" | sort | uniq -c > screens/timing-from-maestro-log.txt
  sed "s/${OTP}/[code]/g" /tmp/flow.log | grep -vi inputText | tail -60 > "screens/$n-log.txt"
}
open() { # NAME TAB PRE1 PRE2 TAP WAIT AWAY
  run "$1" open.yaml -e NAME="$1" -e TAB="$2" -e PRE1="$3" -e PRE2="$4" -e TAP="$5" -e WAIT="$6" -e AWAY="$7"
}
MED=med-row-03e05100-af77-4ecb-b710-c819ac089d28
DOC=doc-row-cd367b90-98f5-4603-9538-44c9b7c2efb3
CHK=doc-row-92eaca82-8a9b-4680-9207-fe3aa5ad6e52-continue

# 1. A new account with nothing in it (04002): the profile card and the empty Health Measurements.
run c-signin signin.yaml -e N=9999904002
open p016-complete-profile tab-bar-today - - profile-card s04 -
open p011-measurements-empty tab-bar-records - - r00-row-measurements hm-list -

# 2. The lane account with data (04000).
run a-signin signin.yaml -e N=9999904000
open p001-today tab-bar-profile - - tab-bar-today today-screen tab-bar-profile
open p002-medications tab-bar-today - - tab-bar-medicines med-list tab-bar-today
open p003-medicine-detail tab-bar-medicines - - $MED med-detail-name -
open p004-schedule tab-bar-medicines med-add - med-add-schedule med-m03-page1 -
open p005-records-home tab-bar-today - - tab-bar-records r00 tab-bar-today
open p006-timeline tab-bar-records - - r00-row-timeline tl-chips -
open p007-documents tab-bar-records - - r00-row-documents rdoc-list -
open p008-record-detail tab-bar-records r00-row-documents - $DOC rec02-status -
open p009-check-screen tab-bar-records r00-row-documents - $CHK check-screen -
open p010-conditions tab-bar-records - - r00-row-conditions con-current -
open p012-measurements tab-bar-records - - r00-row-measurements hm-types -
open p014-add-reading tab-bar-records r00-row-measurements - hm-add hm-add-type -
open p015-profile tab-bar-today - - tab-bar-profile profile-name tab-bar-today
open p017-health-details tab-bar-profile - - profile-row-health health-details-rows -
open p018-allergies tab-bar-profile - - profile-row-allergies allergies-add -
open p020-emergency-contact tab-bar-profile - - profile-row-contact em-name -
open p021-emergency-card tab-bar-profile - - profile-emergency ecard-scroll -
open p024-settings tab-bar-profile - - profile-row-settings settings-row-units -
open p025-notification-settings tab-bar-profile profile-row-settings - settings-row-notifications pn -
open p026-notification-centre tab-bar-today - - today-bell nb-scroll -
open p027-download-data tab-bar-profile profile-row-settings - settings-row-download download-data -
open p028-privacy-security tab-bar-profile - - profile-privacy-security ps-row-lock -
open p029-consent tab-bar-profile profile-row-settings - settings-row-consent consent-health -
open p030-help tab-bar-profile - - profile-row-help help-articles -
run tabs10 tabs10.yaml

# 3. PERF-035: the Records rows with animations on, recorded.
adb shell settings put global window_animation_scale 1
adb shell settings put global transition_animation_scale 1
adb shell settings put global animator_duration_scale 1
adb shell "screenrecord --time-limit 110 --bit-rate 3000000 --size 540x1200 /sdcard/t08-rows.mp4" &
REC=$!
sleep 2
run records-rows records-rows.yaml
adb shell pkill -INT screenrecord || true
wait $REC || true
sleep 2
adb pull /sdcard/t08-rows.mp4 screens/t08-rows.mp4 || true
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0

# 4. Offline: prime every screen online, then the same walk in airplane mode after a restart, then a write.
run visit-online visit.yaml -e P=online
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable || true
adb shell svc data disable || true
sleep 8
adb shell dumpsys connectivity | grep -i "Active default network" | head -2 > screens/offline-state.txt || true
run visit-offline visit.yaml -e P=offline
run offline-write offline-write.yaml
adb shell cmd connectivity airplane-mode disable
adb shell svc wifi enable || true
adb shell svc data enable || true
sleep 15
run visit-back-online visit.yaml -e P=backonline
cat screens/results.txt
cat screens/timing.txt
exit 0
