#!/usr/bin/env bash
# Fails unless the element with the given test id ends above the navigation bar. Usage: assert-above-navbar.sh <id>
# Reads the window's navigation bar inset and the element's bounds, so it also works on screens that block screenshots.
set -euo pipefail
id="$1"
# e.g. "InsetsSource id=... type=navigationBars frame=[0,2274][1080,2400] visible=true"
nav_top=$(adb shell dumpsys window | tr -d '\r' | grep -E '(type=navigationBars|ITYPE_NAVIGATION_BAR).*[Ff]rame=\[' | head -n1 | sed -E 's/.*[Ff]rame=\[[0-9]+,([0-9]+)\].*/\1/')
adb shell uiautomator dump /sdcard/ui.xml >/dev/null
node=$(adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep -E "resource-id=\"([^\"]*/)?$id\"" | head -n1 || true)
bottom=$(printf '%s' "$node" | sed -nE 's/.*bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,([0-9]+)\]".*/\1/p')
if ! [[ "$nav_top" =~ ^[0-9]+$ && "$nav_top" -gt 0 ]]; then echo "No navigation bar inset found" >&2; exit 1; fi
if [[ -z "$bottom" ]]; then echo "$id is not on screen" >&2; exit 1; fi
if (( bottom > nav_top )); then echo "$id ends at $bottom, under the navigation bar at $nav_top" >&2; exit 1; fi
echo "$id ends at $bottom, navigation bar starts at $nav_top"
