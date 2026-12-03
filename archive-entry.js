function addGameEntry(filesystem, path) {
  const stream = filesystem.open(path, 'r+');
  try {
    const size = filesystem.stat(path).size;
    const tailSize = Math.min(size, 65557);
    const tail = new Uint8Array(tailSize);
    filesystem.read(stream, tail, 0, tailSize, size - tailSize);
    const tailView = new DataView(tail.buffer);
    let end = -1;
    for (let i = tailSize - 22; i >= 0; i--) {
      if (tailView.getUint32(i, true) === 0x06054b50 && i + 22 + tailView.getUint16(i + 20, true) === tailSize) { end = i; break; }
    }
    if (end < 0) throw new Error('The game archive has no ZIP directory.');
    const entries = tailView.getUint16(end + 10, true);
    const directorySize = tailView.getUint32(end + 12, true);
    const directoryOffset = tailView.getUint32(end + 16, true);
    if (entries === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff || directoryOffset + directorySize !== size - tailSize + end) throw new Error('Unsupported game archive format.');
    const directory = new Uint8Array(directorySize);
    filesystem.read(stream, directory, 0, directorySize, directoryOffset);
    const encoder = new TextEncoder();
    const name = encoder.encode('main.py');
    const content = encoder.encode("import os, emscripten\nos.chdir('/game')\nemscripten.run_script('window.desktopPrepareFiles()')\n__file__ = '/game/main.py'\nexec(compile(open(__file__, 'rb').read(), __file__, 'exec'))\n");
    let checksum = 0xffffffff;
    for (const byte of content) {
      checksum ^= byte;
      for (let bit = 0; bit < 8; bit++) checksum = (checksum >>> 1) ^ (0xedb88320 & -(checksum & 1));
    }
    checksum = (checksum ^ 0xffffffff) >>> 0;
    const local = new Uint8Array(30 + name.length + content.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(12, 0x5c21, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, content.length, true);
    localView.setUint32(22, content.length, true);
    localView.setUint16(26, name.length, true);
    local.set(name, 30); local.set(content, 30 + name.length);
    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(14, 0x5c21, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, content.length, true);
    centralView.setUint32(24, content.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint32(42, directoryOffset, true);
    central.set(name, 46);
    const endRecord = tail.slice(end);
    const endView = new DataView(endRecord.buffer);
    endView.setUint16(8, entries + 1, true);
    endView.setUint16(10, entries + 1, true);
    endView.setUint32(12, directory.length + central.length, true);
    endView.setUint32(16, directoryOffset + local.length, true);
    let offset = directoryOffset;
    for (const part of [local, directory, central, endRecord]) {
      filesystem.write(stream, part, 0, part.length, offset);
      offset += part.length;
    }
    filesystem.ftruncate(stream.fd, offset);
  } finally {
    filesystem.close(stream);
  }
}
