#!/bin/bash
# Publishes the wabberjocky.co folder: copies photos pasted into photos.md from the vault's
# attachment folder, then commits and pushes any change. launchd runs this every minute.
export PATH="/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
SITE="$(cd "$(dirname "$0")/.." && pwd)"
VAULT="$(dirname "$SITE")"
cd "$SITE" || exit 1

# photos pasted into photos.md land in the vault's attachments folder; bring them in
grep -o '!\[\[[^]|]*' content/photos.md 2>/dev/null | sed 's/!\[\[//' | while read -r name; do
  [ -f "photos/$name" ] && continue
  src=$(find "$VAULT" -path "$SITE" -prune -o -type f -name "$name" -print 2>/dev/null | head -1)
  [ -n "$src" ] && cp "$src" "photos/$name"
done

[ -z "$(git status --porcelain)" ] && exit 0
git add -A
git commit -q -m "edit from obsidian $(date '+%y.%m.%d %H:%M')"
git pull -q --rebase && git push -q && echo "$(date) published"
