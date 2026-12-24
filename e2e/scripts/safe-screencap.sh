#!/usr/bin/env bash
# A screenshot, unless a code is being entered. The screen is dumped before and after the picture; if either dump
# cannot be read, is not of the app, or shows code entry, no picture is kept.
# Usage: safe-screencap.sh <out.png>     (reads $OTP only to recognise it)
out="$1"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
here="$(dirname "$0")"

screen_is_safe() {
  adb shell rm -f /sdcard/safe_dump.xml >/dev/null 2>&1
  adb shell uiautomator dump /sdcard/safe_dump.xml >/dev/null 2>&1
  adb exec-out cat /sdcard/safe_dump.xml > "$tmp/dump.xml" 2>/dev/null
  python3 -I "$here/redact.py" safe "$tmp/dump.xml"
}

rm -f "$out"
if screen_is_safe && adb exec-out screencap -p > "$tmp/shot.png" && screen_is_safe; then
  mv "$tmp/shot.png" "$out"
else
  echo "no screenshot: code entry showing, or the screen could not be checked"
fi
exit 0
