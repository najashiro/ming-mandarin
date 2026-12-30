#!/bin/zsh
cd -- "${0:A:h}" || exit 2
exec "./Probar Ming World.command" --only encounter "$@"
