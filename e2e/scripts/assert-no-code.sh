#!/usr/bin/env bash
# Fails if anything about to be uploaded holds the sign-in code. Prints neither the code nor the matching line.
# Usage: assert-no-code.sh <dir>     (the code is $OTP)
set -u
[ -n "${OTP:-}" ] || { echo "::error::OTP is not set, so the captures cannot be checked"; exit 1; }
[ -d "$1" ] || exit 0
# The pattern goes through a file descriptor, never the command line.
grep -rqaF -f <(printf '%s\n' "$OTP") -- "$1"
found=$?
if [ "$found" = 0 ] || find "$1" | grep -qF -f <(printf '%s\n' "$OTP"); then
  echo "::error::A file to be uploaded contains the sign-in code; nothing is uploaded"
  exit 1
fi
[ "$found" = 1 ] || { echo "::error::The captures could not be checked"; exit 1; }
echo "No file to be uploaded contains the sign-in code."
