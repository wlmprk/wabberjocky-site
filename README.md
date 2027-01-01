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
- **Add a photo:** drag the file into the **photos** folder, then add a line in content/photos.md: `file.jpg | place | caption`.
- **Write a piece:** right-click content/writing → New note → insert the template "website writing". It stays private until it has a title.
- **Log a book or film:** same, in content/logbook with the template "website logbook".
- **Open a project from any text:** link to it with its id, like `[applied anthropology](#aa)`, or the blog with `[will’s blog](#blog)`.

## how publishing works
The Obsidian Git plugin sends your changes to GitHub a minute after you stop typing, and GitHub rebuilds the site. It only touches this folder. It runs while Obsidian is open on your Mac, so edits made on your phone go live once they sync to the Mac and Obsidian is open there. You can also edit straight on github.com/wlmprk/wabberjocky-site.

Only this folder is published. Nothing else in your vault ever leaves your Mac.
