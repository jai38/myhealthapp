#!/usr/bin/env bash
# Fails unless the first element ends above the top of the second, so a tap on it cannot land on the second.
# Usage: assert-above.sh <id> <over-id>   e.g. assert-above.sh em-save tab-bar
set -euo pipefail
adb shell uiautomator dump /sdcard/ui.xml >/dev/null
tree=$(adb shell cat /sdcard/ui.xml | tr -d '\r' | tr '>' '\n')
bounds() { printf '%s\n' "$tree" | grep -E "resource-id=\"([^\"]*/)?$1\"" | head -n1 | sed -nE "s/.*bounds=\"\[[0-9]+,([0-9]+)\]\[[0-9]+,([0-9]+)\]\".*/\\$2/p"; }
bottom=$(bounds "$1" 2)
top=$(bounds "$2" 1)
if [[ -z "$bottom" || -z "$top" ]]; then echo "$1 or $2 is not on screen" >&2; exit 1; fi
if (( bottom > top )); then echo "$1 ends at $bottom, under $2 which starts at $top" >&2; exit 1; fi
echo "$1 ends at $bottom, $2 starts at $top"
