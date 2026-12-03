(function () {
  const deletedKey = 'ddlc-desktop-deleted';
  const charactersKey = 'ddlc-desktop-characters';
  const textFilesKey = 'ddlc-desktop-text-files';
  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
  function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { console.error('Could not save desktop files', error); } }
  function remove(path) {
    if (!FS.analyzePath(path).exists) return;
    const stat = FS.stat(path);
    if (FS.isDir(stat.mode)) { FS.readdir(path).filter(name => name !== '.' && name !== '..').forEach(name => remove(path + '/' + name)); FS.rmdir(path); }
    else FS.unlink(path);
  }
  function encode(bytes) { let result = ''; for (let i = 0; i < bytes.length; i += 8192) result += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(result); }
  function decode(value) { const raw = atob(value); return Uint8Array.from(raw, char => char.charCodeAt(0)); }
  function snapshot() {
    if (!window.desktopFS || !FS.analyzePath('/game/characters').exists) return;
    const files = {};
    FS.readdir('/game/characters').filter(name => name.endsWith('.chr')).forEach(name => {
      const path = '/game/characters/' + name;
      try { files[name] = encode(FS.readFile(path)); } catch {}
    });
    save(charactersKey, files);
  }
  window.desktopRememberDeleted = path => {
    const deleted = read(deletedKey, []);
    if (!deleted.includes(path)) deleted.push(path);
    save(deletedKey, deleted);
    snapshot();
  };
  window.desktopRememberRestored = path => {
    save(deletedKey, read(deletedKey, []).filter(item => item !== path));
    snapshot();
  };
  window.desktopSaveText = (path, text) => {
    if (!path.startsWith('/game/') || path.includes('/../') || path.endsWith('/..')) throw new Error('Invalid game file path.');
    const files = read(textFilesKey, {});
    const previous = localStorage.getItem(textFilesKey);
    files[path] = text;
    localStorage.setItem(textFilesKey, JSON.stringify(files));
    try {
      FS.writeFile(path, text);
      window.desktopRememberRestored(path);
    } catch (error) {
      if (previous === null) localStorage.removeItem(textFilesKey);
      else localStorage.setItem(textFilesKey, previous);
      throw error;
    }
  };
  window.desktopRestoreCharacter = name => {
    if (!['monika.chr', 'natsuki.chr', 'sayori.chr', 'yuri.chr'].includes(name)) throw new Error('Unknown character file.');
    const path = '/game/characters/' + name;
    FS.writeFile(path, FS.readFile('/desktop-characters/' + name));
    window.desktopRememberRestored(path);
  };
  window.desktopPrepareFiles = () => {
    // Games without a configured save_directory use game/saves.
    const saves = '/game/game/saves';
    const persistentSaves = '/home/web_user/.renpy/ddlc-game-saves';
    FS.mkdirTree(persistentSaves);
    if (!FS.analyzePath(saves).exists) FS.symlink(persistentSaves, saves);
    const source = '/desktop-characters';
    const folder = '/game/characters';
    const saved = read(charactersKey, null);
    const deleted = read(deletedKey, []);
    FS.mkdirTree(folder);
    for (const name of FS.readdir(source).filter(name => name.endsWith('.chr'))) {
      const data = FS.readFile(source + '/' + name);
      FS.writeFile('/game/game/' + name, data);
      if (!saved && !deleted.some(path => folder === path || (folder + '/' + name).startsWith(path + '/') || folder + '/' + name === path)) {
        FS.writeFile(folder + '/' + name, data);
      }
    }
    if (saved) {
      FS.readdir(folder).filter(name => name.endsWith('.chr')).forEach(name => {
        if (!(name in saved)) remove(folder + '/' + name);
      });
      Object.entries(saved).forEach(([name, data]) => FS.writeFile(folder + '/' + name, decode(data)));
    }
    Object.entries(read(textFilesKey, {})).forEach(([path, text]) => {
      if (path.startsWith('/game/') && !path.includes('/../') && !path.endsWith('/..')) {
        const directory = path.slice(0, path.lastIndexOf('/'));
        if (FS.analyzePath(directory).exists) FS.writeFile(path, text);
      }
    });
    deleted.forEach(path => { try { remove(path); } catch (error) { console.error(error); } });
    window.desktopFS = FS;
    parent.postMessage('ddlc-files-ready', location.origin);
  };
  const timer = setInterval(() => {
    if (!window.presplashEnd) return;
    clearInterval(timer);
    const exit = window.atExit;
    window.atExit = function () {
      snapshot();
      parent.postMessage('ddlc-game-exited', location.origin);
      return exit();
    };
    const finish = window.presplashEnd;
    window.presplashEnd = function () {
      snapshot();
      setInterval(snapshot, 1000);
      return finish();
    };
  }, 10);
})();
