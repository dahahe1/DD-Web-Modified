# Doki Doki Literature Club! Web Port

Run `python -m http.server 8000` from this folder, then open `http://localhost:8000`.

- `index.html`, `desktop.js`, and `desktop.css` provide the desktop.
- `game.html`, `renpy-pre.js`, `renpy.js`, `renpy.wasm`, `renpy.data`, and `game.zip` run the web build.
- `game/characters` contains the character files used to initialize the game; `game/images` contains the images downloaded by the web build.
- `assets/win7` contains desktop artwork, cursors, and sounds.
- `source` contains the extracted game and Ren'Py source files and the original web launcher. The running web build uses `game.zip`, so changes to `source` do not automatically change the game.

Explorer opens at Computer. Follow Local Disk (C:) > Program Files > Doki Doki Literature Club to reach the running game. Desktop and Downloads are simulated folders, not folders on your PC. Notepad can open and save text files in the simulated Desktop and Downloads folders, and in the running game. Explorer operates on the browser's copy of the game files. Character changes, the Recycle Bin, and Ren'Py saves are stored by the browser; they do not delete or change the files in `game/characters` on disk.

Game saves are stored in IndexedDB and shared by all copies of the game on the same browser origin (scheme, domain, and port), even when the URL path changes. Browser storage cannot be shared automatically between different origins, browsers, or devices. To move saves to a different origin, open the menu in the upper-left corner of the game, choose **Export Saves**, then use **Import Saves** on the new link. Export before losing access to the old origin. Clearing browser site data also removes local saves, so keep an exported backup.

Doki Doki Literature Club! is owned by Team Salvato. This is an unofficial web port.
