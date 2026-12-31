#!/usr/bin/env bash
# Runs Fill nutrition's accuracy eval (scripts/ingredients-eval.mjs) with the Claude key read from Secret Manager and the USDA key read from .env, for this one process only.
# Neither key is printed, put in argv or exported to your shell. The eval calls the real APIs (about 2 cents on Haiku 5.5): you run this, not an agent.
#   scripts/ingredients-eval-run.sh [--model=<id>] [--recipes=<n>]
set -euo pipefail
cd "$(dirname "$0")/.."
KEY="$(gcloud secrets versions access latest --secret=iron-log-anthropic-api-key --project=iron-log-jacgit18)"
[ -n "$KEY" ] || { echo 'The anthropic key secret is empty or unreadable.' >&2; exit 1; }
USDA="$(grep -E '^[[:space:]]*(export[[:space:]]+)?USDA_API_KEY=' .env | tail -1 | cut -d= -f2- | tr -d "\"'" || true)"
[ -n "$USDA" ] || { echo 'USDA_API_KEY is not set in .env.' >&2; exit 1; }
echo "keys read (claude ${#KEY} characters, usda ${#USDA}), running the eval"
ANTHROPIC_API_KEY="$KEY" USDA_API_KEY="$USDA" exec node_modules/.bin/tsx scripts/ingredients-eval.mjs "$@"
