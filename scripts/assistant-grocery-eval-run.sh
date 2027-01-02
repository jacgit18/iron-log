#!/usr/bin/env bash
# Runs the grocery price eval (scripts/assistant-grocery-eval.mjs) with the assistant's Claude key read from Secret Manager for this one process only.
# The key is never printed, never put in argv and never exported to your shell. The eval calls the real API (about $0.06 on Sonnet 5.5): you run this, not an agent.
#   scripts/assistant-grocery-eval-run.sh [--model=claude-haiku-5-5] [--only=1,3] [--print=1]
set -euo pipefail
cd "$(dirname "$0")/.."
KEY="$(gcloud secrets versions access latest --secret=iron-log-assistant-api-key --project=iron-log-jacgit18)"
[ -n "$KEY" ] || { echo 'The assistant key secret is empty or unreadable.' >&2; exit 1; }
echo "key read (${#KEY} characters), running the eval"
ASSISTANT_API_KEY="$KEY" exec node_modules/.bin/tsx scripts/assistant-grocery-eval.mjs "$@"
