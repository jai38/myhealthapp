#!/usr/bin/env bash
# Lane T08 device run 2: offline walk without and with a restart, offline writes, the remaining open times, then
# deactivate / reactivate and delete / restore on a disposable account with a phone PIN set (the app asks the phone
# to confirm). Synthetic dev accounts +91 99999 04000 and 04002. Three codes.
mkdir -p screens
: > screens/results.txt
PIN=1111
run() { # name, flow, then -e pairs
  local n=$1 f=$2; shift 2
  if timeout 420 maestro test -e OTP="$OTP" "$@" --test-output-dir "screens/$n" "e2e/t08/$f" > /tmp/flow.log 2>&1; then r=ok; else r=FAIL; adb exec-out screencap -p > "screens/$n-failure.png"; fi
  echo "$n $r" | tee -a screens/results.txt
  grep -rh "T08TIME" ~/.maestro/tests 2>/dev/null | grep -E "T08TIME [a-z0-9-]+ [0-9]+$" | sed "s/.*T08TIME/T08TIME/" | sort | uniq > screens/timing.txt
  sed "s/${OTP}/[code]/g" /tmp/flow.log | grep -vi inputText | tail -40 > "screens/$n-log.txt"
}
open() { run "$1" open.yaml -e NAME="$1" -e TAB="$2" -e PRE1="$3" -e PRE2="$4" -e TAP="$5" -e WAIT="$6" -e AWAY="$7"; }
pin() { # types the PIN only when a system prompt (not the app) has the focus
  sleep 4; adb exec-out screencap -p > "screens/$1-phone-prompt.png"
  f=$(adb shell dumpsys window | grep mCurrentFocus | head -1); echo "$1 focus: $f" >> screens/focus.txt
  case "$f" in *com.ayoreni*) echo "$1: no phone prompt" >> screens/focus.txt;; *) adb shell input text $PIN; adb shell input keyevent 66;; esac
  sleep 4
}
net() { adb shell dumpsys connectivity | grep -i "Active default network" | head -1 | tee -a screens/network.txt; }

# 1. Lane account with data (04000): online walk, then offline without a restart, offline actions, offline after a restart.
run a-signin signin.yaml -e N=9999904000
run launch-1 launch.yaml -e STOP=true
run walk-online walk.yaml -e P=online
adb shell cmd connectivity airplane-mode enable
sleep 10; net
run walk-offline-warm walk.yaml -e P=warm
run offline-actions offline-actions.yaml
run launch-2 launch.yaml -e STOP=true
run walk-offline-cold walk.yaml -e P=cold
adb shell cmd connectivity airplane-mode disable
sleep 25; net
run walk-back-online walk.yaml -e P=back

# 2. Open times not measured in run 1.
open p008-record-detail tab-bar-records - - r00-recent-d2b4a2ed-6d03-4d44-a25b-20c80df747cb-title rec02-status tab-bar-records
open p019-implants tab-bar-profile profile-row-health - health-implants implants-list -

# 3. Disposable account (04002) with a phone PIN: deactivate, reactivate, delete, restore.
adb shell locksettings set-pin $PIN
sleep 3
run c-signin signin.yaml -e N=9999904002
run c-deactivate-1 tap.yaml -e NAME=deactivate -e A=settings-row-deactivate -e B=deactivate-confirm
pin deactivate
run c-reactivate comeback.yaml -e NAME=reactivate -e N=9999904002 -e BTN=cb-reactivate-action
run c-delete-1 tap.yaml -e NAME=delete -e A=settings-row-delete -e B=delete-intro-continue
pin delete-intro
run c-delete-2 press.yaml -e NAME=delete-skip -e A=delete-skip
pin delete-skip
run c-delete-3 press.yaml -e NAME=delete-account -e A=delete-account
pin delete-account
run c-restore comeback.yaml -e NAME=restore -e N=9999904002 -e BTN=cb-restore-action
adb shell locksettings clear --old $PIN || true
cat screens/results.txt
cat screens/timing.txt
exit 0
