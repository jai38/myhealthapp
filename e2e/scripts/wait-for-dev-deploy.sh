#!/usr/bin/env bash
# Run before the Android device check: the dev API is one task and stops while it is redeployed (infra keeps its
# minimum healthy percent at 0), so a check that overlaps a deploy fails on "Couldn't load this". Waits until no
# "Deploy to AWS (dev)" run of the public backend repo is unfinished. Needs gh and GH_TOKEN (read only).
set -u
repo="${BACKEND_REPO:-jai38/myhealthapp-backend}"
tries="${DEPLOY_WAIT_TRIES:-80}"
pause="${DEPLOY_WAIT_SECONDS:-15}"
for ((i = 1; i <= tries; i++)); do
  if busy=$(gh api "repos/$repo/actions/workflows/deploy-aws-dev.yml/runs?per_page=10" \
    --jq '[.workflow_runs[] | select(.status != "completed")] | length'); then
    if [ "$busy" = "0" ]; then
      echo "No dev deploy is running."
      exit 0
    fi
    echo "A dev deploy is running; waiting ($i of $tries)."
  else
    echo "Could not read the dev deploy runs; trying again ($i of $tries)."
  fi
  sleep "$pause"
done
echo "::error::The dev deploy did not finish (or could not be read). Run the device check again after it."
exit 1
