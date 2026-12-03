const icons = [
  'https://cdn2.steamgriddb.com/icon_thumb/6a13382a520e0420014027350a0b3eb4.png',
  'https://cdn2.steamgriddb.com/icon_thumb/6467c327eaf8940b4dd07a08c63c5e85.png',
  'https://cdn2.steamgriddb.com/icon_thumb/c00193e70e8e27e70601b26161b4ae86.png',
  'https://cdn2.steamgriddb.com/icon_thumb/9381fc93ad66f9ec4b2eef71147a6665.png',
  'https://cdn2.steamgriddb.com/icon/7288251b27c8f0e73f4d7f483b06a785/32/256x256.png',
  'https://cdn2.steamgriddb.com/icon/706df93d9b361db5c2a627c639a40fd7/32/512x512.png',
  'https://cdn2.steamgriddb.com/icon_thumb/46cc87b0bb6d0dccc4fedce8fd20de06.png'
];
const gameIcon = icons[Math.floor(Math.random() * icons.length)];
document.querySelectorAll('.game-icon').forEach(img => img.src = gameIcon);
const frame = document.getElementById('game-frame');
const windows = {game: document.getElementById('game-window'), explorer: document.getElementById('explorer-window'), task: document.getElementById('task-window'), notepad: document.getElementById('notepad-window')};
let topWindow = 10;
let locationPath = 'computer';
let selected = null;
let history = [];
let forwardHistory = [];
let gameStarted = false;
const openTasks = new Set();
function updateTaskbar() {
  document.querySelectorAll('.task-button').forEach(button => {
    const name = button.dataset.open;
    button.classList.toggle('running', openTasks.has(name));
    button.classList.toggle('foreground', openTasks.has(name) && !windows[name].hidden && Number(windows[name].style.zIndex) === topWindow);
  });
}
let bin = [];
const list = document.getElementById('file-list');
const startMenu = document.getElementById('start-menu');
const context = document.getElementById('context-menu');
const dbReady = new Promise((resolve, reject) => {
  const request = indexedDB.open('ddlc-desktop', 2);
  request.onupgradeneeded = () => {
    if (!request.result.objectStoreNames.contains('bin')) request.result.createObjectStore('bin', {keyPath: 'path'});
    if (!request.result.objectStoreNames.contains('documents')) request.result.createObjectStore('documents', {keyPath: 'path'});
  };
  request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result); };
  request.onerror = () => reject(request.error);
});
async function desktopStore(storeName, mode, action) {
  const db = await dbReady;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = action(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
}
function binStore(mode, action) { return desktopStore('bin', mode, action); }
function documentStore(mode, action) { return desktopStore('documents', mode, action); }
function fs() {
  try { return frame.contentWindow.desktopFS || null; } catch { return null; }
}
function focusWindow(name) {
  const win = windows[name];
  win.hidden = false;
  win.style.zIndex = ++topWindow;
  updateTaskbar();
}
function openWindow(name) {
  setStartMenu(false);
  if (name === 'bin') { navigate('bin'); name = 'explorer'; }
  if (name === 'task') document.querySelector('.task-manager-button').hidden = false;
  if (name === 'notepad') document.querySelector('.notepad-button').hidden = false;
  openTasks.add(name);
  if (name === 'game' && !gameStarted) {
    gameStarted = true;
    frame.src = 'game.html?v=10';
    document.getElementById('task-status').textContent = 'Running';
  }
  focusWindow(name);
  if (name === 'explorer') renderFiles();
}
let gameClosing = false;
async function closeWindow(name) {
  if (name === 'notepad' && !discardNotepadChanges()) return false;
  if (name === 'game' && gameStarted) {
    if (gameClosing) return false;
    gameClosing = true;
    try {
      if (frame.contentWindow.desktopFS && frame.contentWindow.flushGameSaves) {
        await frame.contentWindow.flushGameSaves();
      }
    } catch (error) {
      gameClosing = false;
      alert('Could not save game progress to browser storage: ' + error.message + '. The game will stay open so you can try again or export your saves.');
      return false;
    }
    gameClosing = false;
  }
  windows[name].hidden = true;
  if (name === 'task') document.querySelector('.task-manager-button').hidden = true;
  if (name === 'notepad') { document.querySelector('.notepad-button').hidden = true; resetNotepad(); }
  openTasks.delete(name);
  if (name === 'game') {
    frame.removeAttribute('src');
    gameStarted = false;
    document.getElementById('task-status').textContent = 'Not running';
  }
  updateTaskbar();
  if (name === 'game') renderFiles();
  return true;
}
document.querySelectorAll('[data-open]:not(.desktop-icon)').forEach(button => button.addEventListener('click', () => {
  const name = button.dataset.open;
  if (button.classList.contains('task-button') && !windows[name].hidden && Number(windows[name].style.zIndex) === topWindow) {
    windows[name].hidden = true;
    updateTaskbar();
  } else {
    openWindow(name);
  }
}));
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => closeWindow(button.dataset.close)));
document.querySelectorAll('[data-minimize]').forEach(button => button.addEventListener('click', () => { windows[button.dataset.minimize].hidden = true; updateTaskbar(); }));
document.querySelectorAll('[data-maximize]').forEach(button => button.addEventListener('click', () => windows[button.dataset.maximize].classList.toggle('maximized')));
Object.entries(windows).forEach(([name, win]) => {
  win.addEventListener('pointerdown', () => focusWindow(name));
  const bar = win.querySelector('.title-bar');
  bar.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || win.classList.contains('maximized')) return;
    const x = e.clientX - win.offsetLeft, y = e.clientY - win.offsetTop;
    bar.setPointerCapture(e.pointerId);
    const move = event => { win.style.left = Math.max(0, Math.min(innerWidth - 100, event.clientX - x)) + 'px'; win.style.top = Math.max(0, Math.min(innerHeight - 75, event.clientY - y)) + 'px'; };
    const end = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', end); };
    bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', end);
  });
});
const startButton = document.getElementById('start');
const startSearch = document.getElementById('start-search');
function setStartMenu(open) {
  startMenu.hidden = !open;
  startButton.classList.toggle('is-active', open);
  startButton.setAttribute('aria-expanded', String(open));
  if (open) { startSearch.value = ''; filterPrograms(); }
}
function filterPrograms() {
  const query = startSearch.value.trim().toLowerCase();
  document.querySelectorAll('#start-programs button').forEach(button => { button.hidden = !button.textContent.toLowerCase().includes(query); });
}
startButton.onclick = () => setStartMenu(startMenu.hidden);
startSearch.addEventListener('input', filterPrograms);
let desktopWindows = [];
function showDesktop() {
  if (Object.values(windows).some(win => !win.hidden)) {
    desktopWindows = Object.keys(windows).filter(name => !windows[name].hidden);
    desktopWindows.forEach(name => { windows[name].hidden = true; });
  } else {
    desktopWindows.forEach(name => { windows[name].hidden = false; });
    desktopWindows = [];
  }
  updateTaskbar();
}
document.querySelector('.show-desktop').onclick = showDesktop;
document.getElementById('end-task').onclick = () => closeWindow('game');
function clock() {
  const now = new Date();
  document.getElementById('clock').textContent = now.toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}) + '\n' + now.toLocaleDateString();
}
clock(); setInterval(clock, 10000);
function navigate(path, remember = true) {
  if (remember && path !== locationPath) { history.push(locationPath); forwardHistory = []; }
  locationPath = path; selected = null; document.getElementById('explorer-search').value = ''; updateExplorerNavigation(); renderFiles();
}
document.querySelectorAll('[data-location]').forEach(button => button.onclick = () => navigate(button.dataset.location));
function updateExplorerNavigation() {
  document.getElementById('back').disabled = history.length === 0;
  document.getElementById('forward').disabled = forwardHistory.length === 0;
}
document.getElementById('back').onclick = () => { if (history.length) { forwardHistory.push(locationPath); navigate(history.pop(), false); } };
document.getElementById('forward').onclick = () => { if (forwardHistory.length) { history.push(locationPath); navigate(forwardHistory.pop(), false); } };
const virtualFolders = {
  computer: {title: 'Computer', address: 'Computer', parent: null, items: [{name: 'Local Disk (C:)', location: 'c', icon: 'drive'}]},
  c: {title: 'Local Disk (C:)', address: 'Computer  >  Local Disk (C:)', parent: 'computer', items: [{name: 'Program Files', location: 'program-files'}, {name: 'Users', location: 'users'}]},
  'program-files': {title: 'Program Files', address: 'Computer  >  Local Disk (C:)  >  Program Files', parent: 'c', items: [{name: 'Doki Doki Literature Club', location: '/game'}]},
  users: {title: 'Users', address: 'Computer  >  Local Disk (C:)  >  Users', parent: 'c', items: [{name: 'Player', location: 'player'}]},
  player: {title: 'Player', address: 'Computer  >  Local Disk (C:)  >  Users  >  Player', parent: 'users', items: [{name: 'Desktop', location: 'desktop'}, {name: 'Downloads', location: 'downloads'}]},
  desktop: {title: 'Desktop', address: 'Computer  >  Local Disk (C:)  >  Users  >  Player  >  Desktop', parent: 'player', items: [{name: 'Doki Doki Literature Club', location: '/game'}, {name: 'Computer', location: 'computer', icon: 'computer'}, {name: 'Recycle Bin', location: 'bin', icon: 'bin'}]},
  downloads: {title: 'Downloads', address: 'Computer  >  Local Disk (C:)  >  Users  >  Player  >  Downloads', parent: 'player', items: []}
};
function parentFolder(path) {
  if (virtualFolders[path]) return virtualFolders[path].parent;
  if (path === '/game') return 'program-files';
  if (path.startsWith('/game/')) return path.slice(0, path.lastIndexOf('/'));
  return null;
}
windows.explorer.addEventListener('keydown', event => {
  if (!event.altKey) return;
  if (event.key === 'ArrowLeft') { event.preventDefault(); document.getElementById('back').click(); }
  else if (event.key === 'ArrowRight') { event.preventDefault(); document.getElementById('forward').click(); }
  else if (event.key === 'ArrowUp') { event.preventDefault(); const parent = parentFolder(locationPath); if (parent) navigate(parent); }
});
document.getElementById('explorer-view').onclick = () => document.querySelector('.files').classList.toggle('tiles-view');
document.getElementById('refresh').onclick = renderFiles;
document.getElementById('explorer-search').addEventListener('input', renderFiles);
function sizeText(size) { return size ? Math.ceil(size / 1024).toLocaleString() + ' KB' : '0 KB'; }
function openSelected() {
  if (!selected || locationPath === 'bin') return;
  if (selected.location) navigate(selected.location);
  else if (selected.directory) navigate(selected.path);
  else if (selected.document || isTextFile(selected.name)) openNotepadFile(selected.path);
}
function renderBreadcrumbs(path) {
  const trail = document.getElementById('address-trail');
  trail.replaceChildren();
  let crumbs = [];
  if (path === 'bin') crumbs = [{name: 'Recycle Bin', location: 'bin'}];
  else {
    let current = path;
    while (current) {
      const info = virtualFolders[current];
      crumbs.unshift({name: info ? info.title : current === '/game' ? 'Doki Doki Literature Club' : current.split('/').pop(), location: current});
      current = parentFolder(current);
    }
  }
  document.getElementById('address-icon').src = path === 'bin' ? 'assets/win7/bin.7193a1d7.webp' : 'assets/win7/computer.f1f7f519.webp';
  for (const crumb of crumbs) {
    const separator = document.createElement('span'); separator.className = 'breadcrumb-arrow'; separator.textContent = '\u25b8';
    const button = document.createElement('button'); button.textContent = crumb.name; button.title = crumb.name; button.onclick = () => navigate(crumb.location);
    trail.append(separator, button);
  }
}
async function renderFiles() {
  const currentPath = locationPath;
  list.replaceChildren(); selected = null;
  const isBin = currentPath === 'bin';
  const folder = virtualFolders[currentPath];
  renderBreadcrumbs(currentPath);
  document.getElementById('explorer-search').placeholder = 'Search ' + (isBin ? 'Recycle Bin' : folder ? folder.title : currentPath === '/game' ? 'Doki Doki Literature Club' : currentPath.split('/').pop());
  document.getElementById('explorer-title').textContent = isBin ? 'Recycle Bin' : folder ? folder.title : currentPath === '/game' ? 'Doki Doki Literature Club' : currentPath.split('/').pop();
  document.getElementById('details-name').textContent = document.getElementById('explorer-title').textContent;
  document.getElementById('details-icon').src = isBin ? 'assets/win7/bin.7193a1d7.webp' : currentPath === 'computer' ? 'assets/win7/computer.f1f7f519.webp' : currentPath === 'c' ? 'assets/win7/disk-os.1f1c9bad.webp' : 'assets/win7/folder.677f8e80.webp';
  document.getElementById('delete-file').disabled = true;
  document.getElementById('restore-file').hidden = !isBin;
  document.getElementById('restore-file').disabled = true;
  document.getElementById('restore-original').hidden = true;
  document.getElementById('empty-bin').hidden = !isBin;
  let items = [];
  try {
    if (isBin) {
      bin = await binStore('readonly', store => store.getAll());
      if (currentPath !== locationPath) return;
      items = bin.map(item => ({name: item.path.split('/').pop(), path: item.path, directory: item.directory, size: item.size, document: item.document}));
    } else if (folder) {
      items = folder.items.map(item => ({...item, directory: true, virtual: true}));
      if (currentPath === 'desktop' || currentPath === 'downloads') {
        const documents = await documentStore('readonly', store => store.getAll());
        if (currentPath !== locationPath) return;
        items.push(...documents.filter(doc => doc.path.startsWith(currentPath + '/')).map(doc => ({name: doc.path.slice(currentPath.length + 1), path: doc.path, size: new TextEncoder().encode(doc.text).length, document: true})));
      }
      if (!items.length) list.textContent = 'This folder is empty.';
    } else if (!fs()) {
      list.textContent = gameStarted ? 'The game is loading. Please wait...' : 'Open Doki Doki Literature Club to access its files.';
    } else {
      const filesystem = fs();
      items = filesystem.readdir(currentPath).filter(name => name !== '.' && name !== '..').map(name => {
        const path = currentPath + '/' + name;
        const stat = filesystem.stat(path);
        return {name, path, directory: filesystem.isDir(stat.mode), size: stat.size};
      }).sort((a,b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name));
    }
  } catch (error) { list.textContent = 'This folder is unavailable: ' + error.message; }
  const query = document.getElementById('explorer-search').value.trim().toLowerCase();
  items = items.filter(item => item.name.toLowerCase().includes(query));
  for (const item of items) {
    const row = document.createElement('div'); row.className = 'file-row'; row.setAttribute('role','option');
    const name = document.createElement('span'); name.className = 'file-name';
    const icon = document.createElement('img'); icon.className = 'file-icon'; icon.alt = '';
    const iconFiles = {drive: 'assets/win7/disk-os.1f1c9bad.webp', computer: 'assets/win7/computer.f1f7f519.webp', bin: 'assets/win7/bin.7193a1d7.webp'};
    icon.src = iconFiles[item.icon] || (item.directory ? 'assets/win7/folder-s.4debcf84.webp' : 'assets/win7/text-s.3a41b2f4.webp');
    const label = document.createElement('span'); label.textContent = item.name; name.append(icon, label);
    const type = document.createElement('span'); type.className = 'file-type'; type.textContent = item.icon === 'drive' ? 'Local Disk' : item.directory ? 'File folder' : (item.name.includes('.') ? item.name.split('.').pop().toUpperCase() + ' File' : 'File');
    const size = document.createElement('span'); size.className = 'file-size'; size.textContent = item.directory ? '' : sizeText(item.size);
    row.append(name,type,size); list.append(row);
    const select = () => {
      list.querySelectorAll('.selected').forEach(el => el.classList.remove('selected'));
      row.classList.add('selected'); selected = item;
      document.getElementById('delete-file').disabled = !!item.virtual;
      document.getElementById('restore-file').disabled = false;
      document.getElementById('restore-original').hidden = currentPath !== '/game/characters' || !['monika.chr','natsuki.chr','sayori.chr','yuri.chr'].includes(item.name);
    };
    row.onclick = () => { select(); document.getElementById('details-name').textContent = item.name; document.getElementById('details-icon').src = icon.src; };
    row.ondblclick = openSelected;
    row.oncontextmenu = e => { e.preventDefault(); select(); document.getElementById('context-delete').disabled = !!item.virtual; context.style.left = e.clientX + 'px'; context.style.top = e.clientY + 'px'; context.hidden = false; };
  }
  document.getElementById('file-status').textContent = items.length + (items.length === 1 ? ' item' : ' items');
}
function collect(filesystem, path) {
  const stat = filesystem.stat(path);
  if (!filesystem.isDir(stat.mode)) return [{path, data: filesystem.readFile(path)}];
  return [{path, directory: true}, ...filesystem.readdir(path).filter(name => name !== '.' && name !== '..').flatMap(name => collect(filesystem, path + '/' + name))];
}
function removeTree(filesystem, path) {
  const stat = filesystem.stat(path);
  if (filesystem.isDir(stat.mode)) { filesystem.readdir(path).filter(name => name !== '.' && name !== '..').forEach(name => removeTree(filesystem, path + '/' + name)); filesystem.rmdir(path); }
  else filesystem.unlink(path);
}
async function deleteSelected() {
  if (!selected || selected.virtual) return;
  try {
    if (locationPath === 'bin') {
      playDesktopSound('ding');
      if (!confirm('Permanently delete ' + selected.name + '?')) return;
      await binStore('readwrite', store => store.delete(selected.path));
    } else if (selected.document) {
      const doc = await documentStore('readonly', store => store.get(selected.path));
      await binStore('readwrite', store => store.put({path: doc.path, document: true, size: selected.size, text: doc.text}));
      await documentStore('readwrite', store => store.delete(selected.path));
    } else {
      const filesystem = fs();
      if (!filesystem) throw new Error('Open the game first.');
      const entries = collect(filesystem, selected.path);
      await binStore('readwrite', store => store.put({path:selected.path, directory:selected.directory, size:selected.size, entries}));
      removeTree(filesystem, selected.path);
      frame.contentWindow.desktopRememberDeleted(selected.path);
    }
    renderFiles();
  } catch (error) { playDesktopSound('ding'); alert('Could not delete this item: ' + error.message); }
}
async function restoreSelected() {
  if (!selected) return;
  try {
    const item = await binStore('readonly', store => store.get(selected.path));
    if (item.document) {
      if (await documentStore('readonly', store => store.get(item.path))) throw new Error('An item with this name already exists.');
      await documentStore('readwrite', store => store.put({path: item.path, text: item.text}));
      await binStore('readwrite', store => store.delete(item.path));
      renderFiles();
      return;
    }
    const filesystem = fs();
    if (!filesystem) throw new Error('Open the game before restoring files.');
    if (filesystem.analyzePath(item.path).exists) throw new Error('An item with this name already exists.');
    for (const entry of item.entries) {
      if (entry.directory) filesystem.mkdirTree(entry.path);
      else { filesystem.mkdirTree(entry.path.slice(0, entry.path.lastIndexOf('/'))); filesystem.writeFile(entry.path, entry.data); }
    }
    frame.contentWindow.desktopRememberRestored(item.path);
    await binStore('readwrite', store => store.delete(item.path));
    renderFiles();
  } catch (error) { playDesktopSound('ding'); alert('Could not restore this item: ' + error.message); }
}
document.getElementById('delete-file').onclick = deleteSelected;
document.getElementById('restore-file').onclick = restoreSelected;
document.getElementById('restore-original').onclick = () => {
  if (!selected || locationPath !== '/game/characters' || !fs()) return;
  if (!confirm('Restore the original ' + selected.name + '? This changes the file the game is using.')) return;
  try { frame.contentWindow.desktopRestoreCharacter(selected.name); renderFiles(); }
  catch (error) { playDesktopSound('ding'); alert('Could not restore this file: ' + error.message); }
};
document.getElementById('empty-bin').onclick = async () => { playDesktopSound('ding'); if (confirm('Permanently delete everything in the Recycle Bin?')) { await binStore('readwrite', store => store.clear()); renderFiles(); } };
document.getElementById('context-open').onclick = () => { context.hidden = true; openSelected(); };
document.getElementById('context-delete').onclick = () => { context.hidden = true; deleteSelected(); };
document.addEventListener('click', e => { if (!context.contains(e.target)) context.hidden = true; if (!startMenu.contains(e.target) && !e.target.closest('#start')) setStartMenu(false); });
list.addEventListener('keydown', e => { if (e.key === 'Delete') deleteSelected(); if (e.key === 'Enter') openSelected(); });
window.addEventListener('message', event => { if (event.source === frame.contentWindow && event.data === 'ddlc-files-ready' && !windows.explorer.hidden) renderFiles(); });
let fileSignature = '';
setInterval(() => {
  if (windows.explorer.hidden || locationPath === 'bin' || virtualFolders[locationPath] || !fs()) return;
  try {
    const filesystem = fs();
    const signature = filesystem.readdir(locationPath).sort().map(name => {
      const stat = filesystem.stat(locationPath + '/' + name);
      return name + ':' + stat.size + ':' + stat.mtime.getTime();
    }).join('|');
    if (fileSignature && signature !== fileSignature) renderFiles();
    fileSignature = signature;
  } catch { fileSignature = ''; }
}, 2000);
window.addEventListener('message', event => {
  if (event.source !== frame.contentWindow || event.data !== 'ddlc-game-exited') return;
  gameStarted = false;
  openTasks.delete('game');
  updateTaskbar();
  document.getElementById('task-status').textContent = 'Not running';
});
const desktop = document.getElementById('desktop');
const desktopIcons = [...document.querySelectorAll('.desktop-icon')];
const selectionBox = document.getElementById('selection-box');
const soundButton = document.getElementById('desktop-sound');
let soundsMuted = localStorage.getItem('ddlc-desktop-muted') === 'true';
let heardStartup = false;
const sounds = {
  startup: new Audio('assets/win7/startup-win7.5e8a0e1d.mp3'),
  ding: new Audio('assets/win7/ding-win7.ec838932.mp3')
};
Object.values(sounds).forEach(sound => { sound.volume = 0.35; });
function playDesktopSound(name) {
  if (soundsMuted) return;
  const sound = sounds[name];
  sound.currentTime = 0;
  sound.play().catch(() => {});
}
function updateSoundButton() {
  soundButton.setAttribute('aria-pressed', String(soundsMuted));
  soundButton.setAttribute('aria-label', soundsMuted ? 'Unmute desktop sounds' : 'Mute desktop sounds');
  soundButton.title = soundsMuted ? 'Desktop sounds muted' : 'Desktop sounds';
  soundButton.classList.toggle('muted', soundsMuted);
}
updateSoundButton();
const volumePopup = document.getElementById('volume-popup');
const volumeSlider = document.getElementById('volume-slider');
const muteDesktop = document.getElementById('mute-desktop');
soundButton.addEventListener('click', () => {
  volumePopup.hidden = !volumePopup.hidden;
  document.getElementById('calendar-popup').hidden = true;
  document.getElementById('clock-button').setAttribute('aria-expanded', 'false');
});
muteDesktop.addEventListener('click', () => {
  soundsMuted = !soundsMuted;
  localStorage.setItem('ddlc-desktop-muted', String(soundsMuted));
  if (soundsMuted) Object.values(sounds).forEach(sound => sound.pause());
  updateSoundButton();
  muteDesktop.classList.toggle('muted', soundsMuted);
  muteDesktop.setAttribute('aria-label', soundsMuted ? 'Unmute desktop sounds' : 'Mute desktop sounds');
  if (!soundsMuted) playDesktopSound('ding');
});
volumeSlider.addEventListener('input', () => {
  Object.values(sounds).forEach(sound => { sound.volume = Number(volumeSlider.value) / 100; });
});
volumeSlider.addEventListener('change', () => playDesktopSound('ding'));
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('#volume-popup') && !event.target.closest('#desktop-sound')) volumePopup.hidden = true;
});
document.addEventListener('pointerdown', () => {
  if (heardStartup) return;
  heardStartup = true;
  playDesktopSound('startup');
}, {once: true});
function clearDesktopSelection() {
  desktopIcons.forEach(icon => { icon.classList.remove('selected'); icon.setAttribute('aria-selected', 'false'); });
}
function selectDesktopIcon(icon, selected) {
  icon.classList.toggle('selected', selected);
  icon.setAttribute('aria-selected', String(selected));
}
desktopIcons.forEach(icon => {
  icon.setAttribute('aria-selected', 'false');
  icon.addEventListener('click', event => {
    if (!event.ctrlKey && !event.metaKey) clearDesktopSelection();
    selectDesktopIcon(icon, !icon.classList.contains('selected'));
  });
  icon.addEventListener('dblclick', () => openWindow(icon.dataset.open));
  icon.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); openWindow(icon.dataset.open); }
  });
});
desktop.addEventListener('pointerdown', event => {
  if (event.button !== 0 || ![desktop, desktop.querySelector('.desktop-icons')].includes(event.target)) return;
  const bounds = desktop.getBoundingClientRect();
  const startX = event.clientX - bounds.left;
  const startY = event.clientY - bounds.top;
  const previous = new Set(desktopIcons.filter(icon => icon.classList.contains('selected')));
  const additive = event.ctrlKey || event.metaKey;
  if (!additive) clearDesktopSelection();
  desktop.focus({preventScroll: true});
  desktop.setPointerCapture(event.pointerId);
  let dragging = false;
  function move(e) {
    const x = Math.max(0, Math.min(bounds.width, e.clientX - bounds.left));
    const y = Math.max(0, Math.min(bounds.height, e.clientY - bounds.top));
    if (!dragging && Math.hypot(x - startX, y - startY) < 4) return;
    dragging = true;
    const left = Math.min(startX, x), top = Math.min(startY, y);
    const right = Math.max(startX, x), bottom = Math.max(startY, y);
    Object.assign(selectionBox.style, {left: left + 'px', top: top + 'px', width: right - left + 'px', height: bottom - top + 'px'});
    selectionBox.hidden = false;
    desktopIcons.forEach(icon => {
      const rect = icon.getBoundingClientRect();
      const intersects = rect.left < bounds.left + right && rect.right > bounds.left + left && rect.top < bounds.top + bottom && rect.bottom > bounds.top + top;
      selectDesktopIcon(icon, intersects || (additive && previous.has(icon)));
    });
  }
  function finish() {
    selectionBox.hidden = true;
    desktop.removeEventListener('pointermove', move);
    desktop.removeEventListener('pointerup', finish);
    desktop.removeEventListener('pointercancel', finish);
  }
  desktop.addEventListener('pointermove', move);
  desktop.addEventListener('pointerup', finish);
  desktop.addEventListener('pointercancel', finish);
});
desktop.addEventListener('keydown', event => {
  if (event.target !== desktop && !event.target.classList.contains('desktop-icon')) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
    event.preventDefault();
    desktopIcons.forEach(icon => selectDesktopIcon(icon, true));
  } else if (event.key === 'Escape') {
    clearDesktopSelection();
  }
});
const desktopMenu = document.getElementById('desktop-menu');
const iconMenu = document.getElementById('icon-menu');
const taskbarMenu = document.getElementById('taskbar-menu');
const calendarPopup = document.getElementById('calendar-popup');
const clockButton = document.getElementById('clock-button');
let menuIcon = null;
let calendarDate = new Date();
let desktopIconSize = localStorage.getItem('ddlc-icon-size') || 'medium';
let desktopIconsShown = localStorage.getItem('ddlc-icons-shown') !== 'false';
function updateDesktopView() {
  desktop.classList.remove('icons-large', 'icons-medium', 'icons-small', 'icons-hidden');
  desktop.classList.add('icons-' + desktopIconSize);
  desktop.classList.toggle('icons-hidden', !desktopIconsShown);
  document.querySelectorAll('[data-size]').forEach(button => {
    button.classList.toggle('checked-radio', button.dataset.size === desktopIconSize);
  });
  document.getElementById('show-icons').classList.toggle('checked', desktopIconsShown);
}
function hideMenus() {
  desktopMenu.hidden = true;
  iconMenu.hidden = true;
  taskbarMenu.hidden = true;
  context.hidden = true;
}
function placeMenu(menu, x, y) {
  hideMenus();
  setStartMenu(false);
  calendarPopup.hidden = true;
  clockButton.setAttribute('aria-expanded', 'false');
  menu.hidden = false;
  const rect = menu.getBoundingClientRect();
  menu.style.left = Math.max(0, Math.min(x, innerWidth - rect.width - 4)) + 'px';
  menu.style.top = Math.max(0, Math.min(y, innerHeight - rect.height - 4)) + 'px';
  desktopMenu.classList.toggle('flip-submenu', x + rect.width * 2 > innerWidth);
}
updateDesktopView();
desktop.addEventListener('contextmenu', event => {
  const icon = event.target.closest('.desktop-icon');
  if (icon) {
    event.preventDefault();
    clearDesktopSelection();
    selectDesktopIcon(icon, true);
    menuIcon = icon;
    placeMenu(iconMenu, event.clientX, event.clientY);
  } else if (event.target === desktop || event.target === desktop.querySelector('.desktop-icons')) {
    event.preventDefault();
    clearDesktopSelection();
    placeMenu(desktopMenu, event.clientX, event.clientY);
  }
});
document.getElementById('icon-open').onclick = () => { hideMenus(); if (menuIcon) openWindow(menuIcon.dataset.open); };
document.querySelectorAll('[data-size]').forEach(button => button.onclick = () => {
  desktopIconSize = button.dataset.size;
  localStorage.setItem('ddlc-icon-size', desktopIconSize);
  updateDesktopView();
  hideMenus();
});
document.getElementById('show-icons').onclick = () => {
  desktopIconsShown = !desktopIconsShown;
  localStorage.setItem('ddlc-icons-shown', String(desktopIconsShown));
  updateDesktopView();
  hideMenus();
};
document.getElementById('desktop-refresh').onclick = () => {
  hideMenus();
  clearDesktopSelection();
  desktop.classList.add('refreshing');
  setTimeout(() => desktop.classList.remove('refreshing'), 100);
  if (!windows.explorer.hidden) renderFiles();
};
document.getElementById('desktop-computer').onclick = () => { hideMenus(); openWindow('explorer'); };
document.querySelector('.taskbar').addEventListener('contextmenu', event => {
  if (event.target.closest('#start')) return;
  event.preventDefault();
  placeMenu(taskbarMenu, event.clientX, event.clientY);
});
document.getElementById('menu-show-desktop').onclick = () => { hideMenus(); showDesktop(); };
document.getElementById('menu-task-manager').onclick = () => { hideMenus(); openWindow('task'); };
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.system-menu') && !event.target.closest('#context-menu')) hideMenus();
  if (!event.target.closest('#calendar-popup') && !event.target.closest('#clock-button')) {
    calendarPopup.hidden = true;
    clockButton.setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { hideMenus(); calendarPopup.hidden = true; clockButton.setAttribute('aria-expanded', 'false'); }
});
function renderCalendar() {
  const grid = document.getElementById('calendar-grid');
  const today = new Date();
  const year = calendarDate.getFullYear(), month = calendarDate.getMonth();
  document.getElementById('calendar-title').textContent = calendarDate.toLocaleDateString([], {month: 'long', year: 'numeric'});
  document.getElementById('calendar-today').textContent = 'Today: ' + today.toLocaleDateString([], {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
  grid.replaceChildren();
  const firstSunday = new Date(year, month, 1 - new Date(year, month, 1).getDay());
  for (let day = 0; day < 7; day++) {
    const label = document.createElement('strong');
    const date = new Date(2023, 0, 1 + day);
    label.textContent = date.toLocaleDateString([], {weekday: 'short'}).slice(0, 2);
    grid.append(label);
  }
  for (let day = 0; day < 42; day++) {
    const date = new Date(firstSunday.getFullYear(), firstSunday.getMonth(), firstSunday.getDate() + day);
    const cell = document.createElement('span');
    cell.textContent = date.getDate();
    cell.classList.toggle('other-month', date.getMonth() !== month);
    cell.classList.toggle('today', date.toDateString() === today.toDateString());
    grid.append(cell);
  }
}
clockButton.onclick = () => {
  const open = calendarPopup.hidden;
  hideMenus(); setStartMenu(false);
  calendarPopup.hidden = !open;
  clockButton.setAttribute('aria-expanded', String(open));
  if (open) { calendarDate = new Date(); renderCalendar(); }
};
document.getElementById('prev-month').onclick = () => { calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1); renderCalendar(); };
document.getElementById('next-month').onclick = () => { calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1); renderCalendar(); };

const shutdownScreen = document.getElementById('shutdown-screen');
document.getElementById('shutdown').onclick = async () => {
  setStartMenu(false);
  if (!await closeWindow('notepad')) return;
  for (const name of Object.keys(windows).filter(name => name !== 'notepad')) {
    if (!await closeWindow(name)) return;
  }
  shutdownScreen.hidden = false;
};
document.getElementById('restart-desktop').onclick = () => {
  shutdownScreen.hidden = true;
  playDesktopSound('startup');
};
const editor = document.getElementById('notepad-editor');
const notepadTitle = document.getElementById('notepad-title');
const notepadStatus = document.getElementById('notepad-status');
const notepadWrap = document.getElementById('notepad-wrap');
const notepadStatusToggle = document.getElementById('notepad-status-toggle');
let notepadPath = null;
let notepadSaved = '';
let wordWrap = true;
function isTextFile(name) { return /\.(txt|rpy|py|json|md|log|csv|ini|cfg)$/i.test(name); }
function isDocumentPath(path) { return /^(desktop|downloads)\/[^/]+$/.test(path); }
function discardNotepadChanges() {
  return editor.value === notepadSaved || confirm('Discard the changes in Notepad?');
}
function updateNotepad() {
  const name = notepadPath ? notepadPath.split('/').pop() : 'Untitled';
  notepadTitle.textContent = (editor.value === notepadSaved ? '' : '*') + name + ' - Notepad';
  const before = editor.value.slice(0, editor.selectionStart);
  const lines = before.split('\n');
  notepadStatus.textContent = 'Ln ' + lines.length + ', Col ' + (lines[lines.length - 1].length + 1);
  notepadWrap.classList.toggle('checked', wordWrap);
  notepadStatusToggle.classList.toggle('checked', !notepadStatus.hidden);
}
function resetNotepad() { notepadPath = null; editor.value = ''; notepadSaved = ''; updateNotepad(); }
editor.addEventListener('input', updateNotepad);
editor.addEventListener('click', updateNotepad);
editor.addEventListener('keyup', updateNotepad);
async function readTextFile(path) {
  if (isDocumentPath(path)) {
    const doc = await documentStore('readonly', store => store.get(path));
    if (!doc) throw new Error('The file no longer exists.');
    return doc.text;
  }
  const filesystem = fs();
  if (!filesystem || !path.startsWith('/game/')) throw new Error('Open the game to access its files.');
  return new TextDecoder('utf-8', {fatal: true}).decode(filesystem.readFile(path));
}
async function openNotepadFile(path) {
  if (!discardNotepadChanges()) return false;
  try {
    const text = await readTextFile(path);
    notepadPath = path; editor.value = text; notepadSaved = text;
    openWindow('notepad'); updateNotepad(); editor.focus();
    return true;
  } catch (error) { playDesktopSound('ding'); alert('Could not open this file: ' + error.message); return false; }
}
async function saveNotepad(path) {
  if (!path) return saveNotepadAs();
  try {
    if (isDocumentPath(path)) await documentStore('readwrite', store => store.put({path, text: editor.value, modified: Date.now()}));
    else {
      if (!fs()) throw new Error('Open the game to save a game file.');
      frame.contentWindow.desktopSaveText(path, editor.value);
    }
    notepadPath = path; notepadSaved = editor.value; updateNotepad();
    if (!windows.explorer.hidden) renderFiles();
    return true;
  } catch (error) { playDesktopSound('ding'); alert('Could not save this file: ' + error.message); return false; }
}
async function saveNotepadAs() {
  const path = await chooseTextFile('save');
  if (!path) return false;
  return saveNotepad(path);
}
const fileDialog = document.getElementById('file-dialog-overlay');
const fileDialogList = document.getElementById('file-dialog-list');
const fileDialogName = document.getElementById('file-dialog-name');
let dialogFolder = 'desktop';
let dialogMode = 'open';
let dialogResolve = null;
function closeFileDialog(value = null) {
  fileDialog.hidden = true;
  const resolve = dialogResolve; dialogResolve = null;
  if (resolve) resolve(value);
  editor.focus();
}
async function dialogItems(folder) {
  if (virtualFolders[folder]) {
    const items = virtualFolders[folder].items.filter(item => item.location !== 'bin').map(item => ({name: item.name, location: item.location, directory: true}));
    if (folder === 'desktop' || folder === 'downloads') {
      const documents = await documentStore('readonly', store => store.getAll());
      items.push(...documents.filter(doc => doc.path.startsWith(folder + '/')).map(doc => ({name: doc.path.slice(folder.length + 1), path: doc.path})));
    }
    return items;
  }
  const filesystem = fs();
  if (!filesystem) throw new Error('Open the game to access its files.');
  return filesystem.readdir(folder).filter(name => name !== '.' && name !== '..').map(name => {
    const path = folder + '/' + name;
    return {name, path, location: path, directory: filesystem.isDir(filesystem.stat(path).mode)};
  }).filter(item => item.directory || isTextFile(item.name)).sort((a,b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name));
}
async function showDialogFolder(folder) {
  dialogFolder = folder;
  const requested = folder;
  document.getElementById('file-dialog-path').textContent = virtualFolders[folder]?.address || ('Computer > Local Disk (C:) > Program Files > Doki Doki Literature Club' + folder.slice(5).replaceAll('/', ' > '));
  fileDialogList.replaceChildren();
  try {
    const items = await dialogItems(folder);
    if (requested !== dialogFolder || fileDialog.hidden) return;
    if (!items.length) { fileDialogList.textContent = 'This folder is empty.'; return; }
    for (const item of items) {
      const button = document.createElement('button'); button.className = 'file-dialog-item';
      const icon = document.createElement('img'); icon.src = item.directory ? 'assets/win7/folder-s.4debcf84.webp' : 'assets/win7/text-s.3a41b2f4.webp'; icon.alt = '';
      const label = document.createElement('span'); label.textContent = item.name; button.append(icon, label);
      button.onclick = () => { if (!item.directory) fileDialogName.value = item.name; };
      button.ondblclick = () => { if (item.directory) showDialogFolder(item.location); else { fileDialogName.value = item.name; acceptFileDialog(); } };
      fileDialogList.append(button);
    }
  } catch (error) { fileDialogList.textContent = error.message; }
}
function chooseTextFile(mode) {
  if (dialogResolve) closeFileDialog();
  dialogMode = mode;
  document.getElementById('file-dialog-title').textContent = mode === 'save' ? 'Save As' : 'Open';
  document.getElementById('file-dialog-ok').textContent = mode === 'save' ? 'Save' : 'Open';
  fileDialogName.value = mode === 'save' && notepadPath ? notepadPath.split('/').pop() : '';
  fileDialog.hidden = false;
  const initialFolder = notepadPath ? notepadPath.slice(0, notepadPath.lastIndexOf('/')) : (locationPath.startsWith('/game') ? locationPath : 'desktop');
  showDialogFolder(initialFolder);
  fileDialogName.focus();
  return new Promise(resolve => { dialogResolve = resolve; });
}
async function acceptFileDialog() {
  let name = fileDialogName.value.trim();
  if (!name || name === '.' || name === '..' || /[\\/:*?"<>|\x00-\x1f]/.test(name)) { alert('Enter a valid file name.'); return; }
  if (dialogMode === 'save' && !name.includes('.')) name += '.txt';
  if (!isTextFile(name)) { alert('Choose a text file.'); return; }
  if (!(dialogFolder === 'desktop' || dialogFolder === 'downloads' || dialogFolder === '/game' || dialogFolder.startsWith('/game/'))) { alert('Choose Desktop, Downloads, or a game folder.'); return; }
  const path = dialogFolder + '/' + name;
  try {
    let exists;
    if (isDocumentPath(path)) exists = !!(await documentStore('readonly', store => store.get(path)));
    else { if (!fs()) throw new Error('Open the game to access its files.'); exists = fs().analyzePath(path).exists; }
    if (dialogMode === 'open' && !exists) { alert('File not found.'); return; }
    if (dialogMode === 'save' && exists && !confirm(name + ' already exists. Replace it?')) return;
    closeFileDialog(path);
  } catch (error) { alert(error.message); }
}
document.getElementById('file-dialog-up').onclick = () => { const parent = parentFolder(dialogFolder); if (parent) showDialogFolder(parent); };
document.querySelectorAll('[data-dialog-location]').forEach(button => button.onclick = () => showDialogFolder(button.dataset.dialogLocation));
document.getElementById('file-dialog-ok').onclick = acceptFileDialog;
document.getElementById('file-dialog-close').onclick = () => closeFileDialog();
document.getElementById('file-dialog-cancel').onclick = () => closeFileDialog();
fileDialogName.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); acceptFileDialog(); } });
function closeNotepadMenus() { document.querySelectorAll('.notepad-dropdown').forEach(menu => { menu.hidden = true; }); }
document.querySelectorAll('.notepad-menu-toggle').forEach(button => button.onclick = () => { const menu = button.nextElementSibling, open = menu.hidden; closeNotepadMenus(); menu.hidden = !open; });
document.addEventListener('pointerdown', event => { if (!event.target.closest('.notepad-menu')) closeNotepadMenus(); });
async function notepadCommand(command) {
  closeNotepadMenus();
  if (command === 'new') { if (discardNotepadChanges()) { resetNotepad(); editor.focus(); } }
  else if (command === 'open') { const path = await chooseTextFile('open'); if (path) await openNotepadFile(path); }
  else if (command === 'save') await saveNotepad(notepadPath);
  else if (command === 'save-as') await saveNotepadAs();
  else if (command === 'exit') closeWindow('notepad');
  else if (command === 'wrap') { wordWrap = !wordWrap; editor.wrap = wordWrap ? 'soft' : 'off'; updateNotepad(); }
  else if (command === 'status') { notepadStatus.hidden = !notepadStatus.hidden; updateNotepad(); }
  else if (command === 'select-all') { editor.focus(); editor.select(); }
  else if (command === 'paste') {
    try { const text = await navigator.clipboard.readText(); editor.focus(); editor.setRangeText(text, editor.selectionStart, editor.selectionEnd, 'end'); updateNotepad(); }
    catch { alert('Paste using Ctrl+V.'); editor.focus(); }
  } else if (command === 'copy' || command === 'cut') {
    const text = editor.value.slice(editor.selectionStart, editor.selectionEnd);
    try {
      await navigator.clipboard.writeText(text);
      if (command === 'cut') editor.setRangeText('', editor.selectionStart, editor.selectionEnd, 'end');
      editor.focus(); updateNotepad();
    } catch { alert('Use Ctrl+' + (command === 'cut' ? 'X' : 'C') + ' to ' + command + '.'); editor.focus(); }
  } else if (command === 'delete') { editor.setRangeText('', editor.selectionStart, editor.selectionEnd, 'end'); editor.focus(); updateNotepad(); }
  else if (command === 'undo') { editor.focus(); document.execCommand('undo'); updateNotepad(); }
}
document.querySelectorAll('[data-notepad]').forEach(button => button.onclick = () => notepadCommand(button.dataset.notepad));
windows.notepad.addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey)) return;
  const commands = {n:'new',o:'open',s:event.shiftKey ? 'save-as' : 'save'};
  const command = commands[event.key.toLowerCase()];
  if (command) { event.preventDefault(); notepadCommand(command); }
});
fileDialog.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); closeFileDialog(); } });
updateNotepad();
