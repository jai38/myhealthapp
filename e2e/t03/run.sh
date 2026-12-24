#!/usr/bin/env bash
# Lane T03, second emulator run: Undo, dark toast and the offline dose queue. One sign-in (lane account +91 99999 09701),
# then each flow on its own; a failure does not stop the rest. Synthetic dev data only.
mkdir -p screens
: > screens/results.txt
PKG=com.ayoreni.app.dev
note() { echo "$(date -u +%H:%M:%S) $*" | tee -a screens/results.txt; }
flow() {
  local n=$1; shift; local f=$1; shift
  if timeout 600 maestro test -e OTP="$OTP" "$@" --test-output-dir "screens/$n" "$f" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL; adb exec-out screencap -p > "screens/$n-failure.png"; fi
  note "$n $r"
  sed "s/${OTP}/[code]/g" /tmp/flow.log | grep -vi inputText > "screens/$n-log.txt"
}
air() { adb shell cmd connectivity airplane-mode "$1"; sleep "${2:-4}"; note "airplane-mode $1"; }
T=e2e/t03
flow 00-signin $T/00-signin.yaml
flow 31-undo $T/31-undo.yaml
adb shell cmd uimode night yes
flow 32-dark $T/32-dark.yaml
adb shell cmd uimode night no
flow relaunch $T/relaunch.yaml
air enable
flow 33-offline $T/33-offline.yaml
flow 34-offline-add $T/34-offline-add.yaml
air disable 2
flow 35-reconnect $T/35-reconnect.yaml
air enable
flow 36-kill $T/36-queue.yaml -e NAME="Testmed Kill" -e ANSWER=skipped -e SHOT=36-kill
adb shell am force-stop $PKG; note "app killed"
flow 37-reopen $T/37-reopen.yaml
air disable 2
flow 35-reconnect-kill $T/35-reconnect.yaml
air enable
flow 36-flap $T/36-queue.yaml -e NAME="Testmed Flap" -e ANSWER=missed -e SHOT=36-flap
for i in 1 2 3; do air disable 1; air enable 1; done
air disable 2
flow 35-reconnect-flap $T/35-reconnect.yaml
air enable
flow 36-out $T/36-queue.yaml -e NAME="Testmed Out" -e ANSWER=skipped -e SHOT=36-out
flow 38-signout $T/38-signout.yaml
air disable 2
flow 35-reconnect-out $T/35-reconnect.yaml
adb shell cmd connectivity airplane-mode disable
