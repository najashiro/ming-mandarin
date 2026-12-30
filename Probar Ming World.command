#!/bin/zsh
# Double-click in Finder to run the bot and open its local report.
cd -- "${0:A:h}" || exit 2
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export WORLD_BOT_OPEN=1
exec node scripts/world-bot/runner.mjs "$@"
