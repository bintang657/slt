'use strict';
// Small, dependency-free project backup format shared by the browser and tests.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SlateProject = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MAX_FILES = 300;
  const MAX_BYTES = 8 * 1024 * 1024;
  const NAME = /^(?:[\w-]+\/)*(?:\.?[\w-][\w.-]*\.[A-Za-z0-9]{1,10}|\.[\w-]{1,20}|Dockerfile|Makefile)$/;
  function validate(files) {
    if (!files || typeof files !== 'object' || Array.isArray(files)) throw new Error('Daftar file proyek tidak valid.');
    const names = Object.keys(files);
    if (names.length > MAX_FILES) throw new Error('Proyek berisi terlalu banyak file (maksimal 300).');
    const clean = Object.create(null);
    let bytes = 0;
    for (const name of names) {
      if (!NAME.test(name) || name.split('/').some(p => p === '.' || p === '..')) throw new Error('Path file tidak aman: ' + String(name).slice(0, 80));
      if (typeof files[name] !== 'string') throw new Error('Isi file harus berupa teks: ' + name);
      bytes += new TextEncoder().encode(files[name]).length;
      if (bytes > MAX_BYTES) throw new Error('Ukuran proyek melebihi 8 MB.');
      clean[name] = files[name];
    }
    return clean;
  }
  function encode(state) {
    const files = validate(state && state.files);
    const active = typeof state.active === 'string' && Object.prototype.hasOwnProperty.call(files, state.active) ? state.active : Object.keys(files)[0] || '';
    return JSON.stringify({ format: 'slate-workspace', version: 1, savedAt: Date.now(), active, files }, null, 2);
  }
  function decode(text) {
    if (typeof text !== 'string' || text.length > MAX_BYTES * 2) throw new Error('File proyek kosong atau terlalu besar.');
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('File proyek bukan JSON yang valid.'); }
    if (!data || data.format !== 'slate-workspace' || data.version !== 1) throw new Error('Format proyek Slate tidak dikenal.');
    const files = validate(data.files);
    const active = typeof data.active === 'string' && Object.prototype.hasOwnProperty.call(files, data.active) ? data.active : Object.keys(files)[0] || '';
    return { files, active };
  }
  return { MAX_FILES, MAX_BYTES, validate, encode, decode };
});
