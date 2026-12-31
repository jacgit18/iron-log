#!/usr/bin/env bash
# Runs the nutrition probe (scripts/assistant-nutrition-eval.mjs) with the assistant's Claude key read from Secret Manager for this one process only.
# The key is never printed, never put in argv and never exported to your shell. The eval calls the real API (about $0.30 on Sonnet 5.5): you run this, not an agent.
#   scripts/assistant-nutrition-eval-run.sh [--model=claude-haiku-5-5] [--only=1,6] [--print=1,6]
set -euo pipefail
cd "$(dirname "$0")/.."
KEY="$(gcloud secrets versions access latest --secret=iron-log-assistant-api-key --project=iron-log-jacgit18)"
[ -n "$KEY" ] || { echo 'The assistant key secret is empty or unreadable.' >&2; exit 1; }
echo "key read (${#KEY} characters), running the probe"
ASSISTANT_API_KEY="$KEY" exec node_modules/.bin/tsx scripts/assistant-nutrition-eval.mjs "$@"
