#!/usr/bin/env bash
# T11 (accessibility and look, part 3): screenshots and UI trees of the family, settings and cross-cutting screens.
set +e
P=com.ayoreni.app.dev
mkdir -p screens/t11
maestro test -e OTP="$OTP" --test-output-dir screens e2e/t11/signin.yaml || { bash e2e/scripts/capture-failure.sh signin; exit 1; }

snap() { adb exec-out screencap -p > "screens/t11/$1.png"; adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb exec-out cat /sdcard/u.xml > "screens/t11/$1.xml.txt" 2>/dev/null; sed -i -E 's/(text|content-desc)="[0-9 ]{4,12}"/\1="[digits]"/g' "screens/t11/$1.xml.txt"; }
size() { adb shell wm size | tail -1 | grep -oE '[0-9]+x[0-9]+'; }
up() { local s w h; s=$(size); w=${s%x*}; h=${s#*x}; adb shell input swipe $((w/2)) $((h*7/10)) $((w/2)) $((h*2/10)) 300; sleep 1; }
cold() { adb shell am force-stop $P; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 7; }
link() { adb shell am start -W -a android.intent.action.VIEW -d "'ayoreni-dev://$1'" $P >/dev/null; sleep 4; }
bounds() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml | tr '>' '\n' | grep "$1" | sed -n "${2:-1}p" | sed -nE 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/p'; }
tap() { local b; b=$(bounds "$1" "$2"); [ -z "$b" ] && return 1; set -- $b; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); sleep 2; }

ROUTES="emergency-contact emergency-card emergency-card-edit emergency-medical-id manage-profiles family-add-adult family-add-child family-who settings notifications reminders-help consent privacy-security change-number download-data legal help notification-centre profile health-profile personal-details"

# A: 360 dp wide, largest text (top, scrolled once, scrolled to the end).
adb shell wm density 480; adb shell settings put system font_scale 2.0
for r in $ROUTES; do cold; link "$r"; snap "A-$r-1"; up; snap "A-$r-2"; up; up; up; snap "A-$r-3"; done

# B: 360x640 dp, three-button navigation, normal text: end of scroll, then Android Back.
adb shell settings put system font_scale 1.0; adb shell wm size 1080x1920
adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton; sleep 8
for r in $ROUTES; do cold; link "$r"; up; up; up; up; snap "B-$r-end"; adb shell input keyevent 4; sleep 2; snap "B-$r-back"; adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' > "screens/t11/B-$r-back-activity.txt"; done

# C: keyboard open, field by field, at 360x640.
for r in emergency-contact family-add-adult family-add-child personal-details health-profile; do
  cold; link "$r"; snap "C-$r-0"
  for i in 1 2 3; do
    tap 'class="android.widget.EditText"' $i || { up; continue; }
    snap "C-$r-$i"; adb shell input text "Aa"; sleep 1; snap "C-$r-$i-typed"; adb shell input keyevent 4; sleep 1
  done
done
# C2: Back with unsaved text (keyboard closed first).
for r in emergency-contact family-add-child; do
  cold; link "$r"; tap 'class="android.widget.EditText"' 1; adb shell input text "Unsaved"; sleep 1
  adb shell input keyevent 4; sleep 1; adb shell input keyevent 4; sleep 2; snap "C2-$r-after-back"
done

# D: 320 and 360 dp: tab headers and tab bar at font 1.0, 1.3, 1.6.
adb shell wm size 1080x2400
for d in 540 480; do for f in 1.0 1.3 1.6; do
  adb shell wm density $d; adb shell settings put system font_scale $f
  for r in "" records medications profile; do cold; link "$r"; snap "D-$d-$f-${r:-today}"; done
done; done

# E: dark theme, font 1.3, 360 dp.
adb shell wm density 480; adb shell settings put system font_scale 1.3; adb shell cmd uimode night yes
for r in emergency-card-edit legal notification-centre family-who consent; do cold; link "$r"; snap "E-$r"; done
adb shell cmd uimode night no

# F: rotate, tablet size, small phone with large display size, remove animations.
adb shell settings put system font_scale 1.0; adb shell wm density 420
cold; link settings; adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 3; snap F-landscape-settings; adb shell settings put system user_rotation 0; sleep 2
adb shell wm size 1600x2560; adb shell wm density 320
for r in "" records settings emergency-card manage-profiles; do cold; link "$r"; snap "F-tablet-${r:-today}"; done
adb shell wm size 1080x1920; adb shell wm density 540; adb shell settings put system font_scale 1.3
for r in "" medications settings family-add-adult; do cold; link "$r"; snap "F-small-${r:-today}"; done
adb shell settings put system font_scale 1.0; adb shell wm size 1080x2400; adb shell wm density 420
adb shell settings put global animator_duration_scale 0; adb shell settings put global transition_animation_scale 0
cold; link profile; snap F-noanim-profile

# G: tab switching by tapping the tab bar.
cold
for t in records medicines profile today; do tap "tab-bar-$t\""; sleep 1; snap "G-tab-$t"; done

# H: app lock screen at large text and dark.
adb shell locksettings set-pin 1234
cold; link privacy-security
tap 'ps-row-lock"'; snap H-lock-settings; tap 'ps-lock-switch"'; snap H-lock-switch; adb shell input text 1234; adb shell input keyevent 66; sleep 3; snap H-lock-on
adb shell wm density 480; adb shell settings put system font_scale 2.0; cold; snap H-locked-large; adb shell input keyevent 4; sleep 2
adb shell cmd uimode night yes; cold; snap H-locked-dark
adb shell cmd uimode night no; adb shell settings put system font_scale 1.0; adb shell locksettings clear --old 1234
adb logcat -d -s ReactNativeJS:E AndroidRuntime:E | grep -viE 'otp|code' | tail -100 > screens/t11/errors.txt
exit 0
