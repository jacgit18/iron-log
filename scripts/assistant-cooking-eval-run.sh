#!/usr/bin/env bash
# Runs the cooking eval (scripts/assistant-cooking-eval.mjs) with the assistant's Claude key read from Secret Manager for this one process only.
# The key is never printed, never put in argv and never exported to your shell. The eval calls the real API (estimated $0.10 to $0.30 a run on Sonnet 5.5): you run this, not an agent.
#   scripts/assistant-cooking-eval-run.sh [--baseline] [--only=1,6] [--print=1,6]
set -euo pipefail
cd "$(dirname "$0")/.."
KEY="$(gcloud secrets versions access latest --secret=iron-log-assistant-api-key --project=iron-log-jacgit18)"
[ -n "$KEY" ] || { echo 'The assistant key secret is empty or unreadable.' >&2; exit 1; }
echo "key read (${#KEY} characters), running the eval"
ASSISTANT_API_KEY="$KEY" exec node_modules/.bin/tsx scripts/assistant-cooking-eval.mjs "$@"
