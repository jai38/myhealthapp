#!/usr/bin/env bash
# Lane T10 Android checks. Usage: t10-run.sh big|kb   (synthetic dev data; screenshots only are kept)
set +e
mode="$1"
adb shell wm size 1080x1920 && adb shell wm density 480
adb shell settings put system font_scale 1.0
adb shell settings put global hide_error_dialogs 1
sleep 45
adb install -r app.apk
adb shell pm grant com.ayoreni.app.dev android.permission.POST_NOTIFICATIONS
adb push e2e/maestro/t10/t10rx.png /sdcard/Download/t10rx.png
maestro test -e OTP="$OTP" --test-output-dir /tmp/signin e2e/maestro/t10/signin.yaml || { echo SIGNIN FAILED; adb logcat -d -s ReactNativeJS:V AndroidRuntime:E | grep -viE 'otp|code' | tail -50; exit 1; }
mkdir -p screens
if [ "$mode" = big ]; then
  adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton
  adb shell settings put system font_scale 2.0
  sleep 8
  pats="big"
else
  adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton
  sleep 8
  pats="kb back"
fi
: > screens/flows.txt
for p in $pats; do
  for f in e2e/maestro/t10/$p-*.yaml; do
    n=$(basename "$f" .yaml)
    (cd screens && timeout 300 maestro test --test-output-dir "out-$n" "../$f" > "$n.log" 2>&1)
    rc=$?
    echo "$n $rc" >> screens/flows.txt
    [ $rc != 0 ] && adb exec-out screencap -p > "screens/FAIL-$n.png"
    grep -E 'FAILED|WARNED|SKIPPED' "screens/$n.log" | head -8 >> screens/flows.txt
    rm -f "screens/$n.log"
  done
done
exit 0
