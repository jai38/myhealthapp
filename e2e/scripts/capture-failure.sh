#!/usr/bin/env bash
# Called by the Android device check when a flow fails: saves what is needed to see why (the screen, the window
# stack, the accessibility tree and the device log). Synthetic dev data only. The sign-in code never reaches a
# file: its value is replaced, short digit-only texts are masked, and log lines that mention a code are dropped.
# Usage: capture-failure.sh <label>     (reads the code's value from $OTP only to remove it)
set +e
label="${1:-run}"
out="screens/failure-$label"
mkdir -p "$out"

scrub() {
  if [ -n "${OTP:-}" ]; then sed -e "s/${OTP}/[code]/g"; else cat; fi |
    sed -E -e 's/((text|hintText|accessibilityText|content-desc|contentDescription)"? *[=:] *")[0-9 ]{1,12}"/\1[digits]"/g'
}
drop_code_lines() { grep -viE 'otp|passcode|verification code|inputText' ; }

# No picture while a code is being entered.
bash "$(dirname "$0")/safe-screencap.sh" "screens/99-failure-$label.png"
# The app's own errors first (small), then the whole log's tail without the tag filter.
adb logcat -d -s ReactNativeJS:V AndroidRuntime:E ReactNative:E | drop_code_lines | scrub > screens/crash-log.txt
adb logcat -d -v threadtime -t 15000 | grep -v 'Maestro' | drop_code_lines | scrub > "$out/logcat-tail.txt"
# Which window has focus, and every window of the app (a Modal is its own window).
{
  adb shell dumpsys window displays | grep -E 'mCurrentFocus|mFocusedApp|mTopFullscreen|mResumeActivity'
  echo '--- windows'
  adb shell dumpsys window windows | grep -E 'Window #|mCurrentFocus|mFocusedApp|package=|ty=|fl=|pfl=|mHasSurface|isOnScreen|mFrame=|isVisible'
} | scrub > "$out/windows.txt"
adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity|mFocusedApp|ResumedActivity|\* Hist|state=' | scrub > "$out/activity-top.txt"
echo '--- top activity view tree' >> "$out/activity-top.txt"
adb shell dumpsys activity top | grep -v 'mText=' | head -n 600 | scrub >> "$out/activity-top.txt"
# The accessibility tree as Maestro sees it, and as the phone's own dump sees it.
timeout 120 maestro hierarchy 2>/dev/null | scrub > "$out/maestro-hierarchy.txt"
adb shell uiautomator dump /sdcard/window_dump.xml >/dev/null 2>&1
adb exec-out cat /sdcard/window_dump.xml 2>/dev/null | scrub > "$out/uiautomator-dump.txt"
adb shell settings get system font_scale > "$out/device.txt"
adb shell wm size >> "$out/device.txt"
adb shell wm density >> "$out/device.txt"
adb shell cmd uimode night >> "$out/device.txt"
exit 0
