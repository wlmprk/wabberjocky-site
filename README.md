# start here

This folder is wabberjocky.co. Edit any note in it and the live site updates by itself, usually within two minutes.

## where things are
- **content/about.md**: your name, currently, background, dream, motivation, contact
- **content/projects.md**: each project and the page it opens
- **content/photos.md**: every photo on the wall, with a place and caption
- **content/writing/**: one note per piece of writing
- **content/logbook/**: one note per book, film, essay or reference
- **photos/**: the photo files themselves

## how to
- **Change words:** open the note, type, done. Keep the `label: text` shape, and write links as `[words](https://address)`.
- **Add a photo:** paste or drag it onto a new line in content/photos.md, then add ` | place | caption` after it.
- **Write a piece:** right-click content/writing → New note → insert the template "website writing". It stays private until it has a title.
- **Log a book or film:** same, in content/logbook with the template "website logbook".
- **Open a project from any text:** link to it with its id, like `[mise en place](#mise)`.

## how publishing works
A helper on your Mac checks this folder every minute and sends any change to GitHub, which rebuilds the site. Edits made on your phone sync to the Mac through Obsidian Sync and publish from there, so the Mac needs to be on and awake for those to go live. You can also edit straight on github.com/wlmprk/wabberjocky-site.

Only this folder is published. Nothing else in your vault ever leaves your Mac.
