/* Slate · live result preview (kept isolated from the chat origin) */
(() => {
  const core = window.SlatePreviewCore;
  if (!core) return;
  const work = document.getElementById('workarea'), panel = document.getElementById('preview-panel');
  const frame = document.getElementById('result-frame'), title = document.getElementById('preview-title');
  const status = document.getElementById('preview-status'), empty = document.getElementById('preview-empty');
  const refresh = document.getElementById('preview-refresh'), chatTab = document.getElementById('mobile-chat-tab'), previewTab = document.getElementById('mobile-preview-tab');
  let source = '', lastRendered = '', renderTimer = 0, mobileView = 'preview';
  const setMobileView = view => {
    mobileView = view;
    work.dataset.mobileView = view;
    chatTab?.classList.toggle('on', view === 'chat');
    previewTab?.classList.toggle('on', view === 'preview');
    chatTab?.setAttribute('aria-selected', view === 'chat');
    previewTab?.setAttribute('aria-selected', view === 'preview');
  };
  const show = () => {
    work.classList.add('preview-open');
    setMobileView('preview');
    panel.setAttribute('aria-hidden', 'false');
  };
  const hide = () => {
    work.classList.remove('preview-open');
    panel.setAttribute('aria-hidden', 'true');
    frame.srcdoc = '';
    source = lastRendered = '';
    clearTimeout(renderTimer); renderTimer = 0;
  };
  const setFiles = (files, complete) => {
    const result = core.build(files);
    title.textContent = result.title || result.files[0] || 'Hasil proyek';
    if (!result.runnable) {
      frame.hidden = true; empty.hidden = false;
      const hasFiles = result.files.length > 0;
      const heading = hasFiles ? 'File proyek siap' : (complete ? 'Belum ada hasil pratinjau' : 'Menyiapkan pratinjau');
      const message = hasFiles ? result.reason : (complete ? 'Jawaban ini belum menghasilkan file web yang dapat dirender di sini.' : result.reason);
      empty.innerHTML = '<div class="preview-empty-icon">{ }</div><h2>' + heading + '</h2><p>' + escapeHtml(message) + '</p>' +
        (hasFiles ? '<div class="preview-files">' + result.files.map(n => '<span>' + escapeHtml(n) + '</span>').join('') + '</div>' : '');
      status.textContent = complete ? (hasFiles ? result.files.length + ' file dibuat' : 'Tidak ada pratinjau') : 'Menunggu hasil';
      lastRendered = JSON.stringify(files);
      return;
    }
    frame.hidden = false; empty.hidden = true;
    const next = result.html;
    if (next !== lastRendered) { frame.srcdoc = next; lastRendered = next; }
    status.textContent = complete ? 'Pratinjau siap' : 'Sedang dibuat…';
  };
  const escapeHtml = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const render = complete => {
    clearTimeout(renderTimer); renderTimer = 0;
    const files = core.parse(source);
    setFiles(files, complete);
  };
  const update = (text, complete = false) => {
    source = String(text || '');
    if (complete) render(true);
    else if (!renderTimer) renderTimer = setTimeout(() => render(false), 320);
  };
  const restore = (messages = []) => {
    let codeIndex = -1;
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].r === 'user' && messages[i].code) { codeIndex = i; break; }
    if (codeIndex < 0) { hide(); return; }
    const answers = messages.slice(codeIndex + 1).filter(m => m.r === 'a');
    const answer = [...answers].reverse().find(m => Object.keys(core.parse(m.c)).length) || answers[answers.length - 1];
    show();
    source = answer ? answer.c : '';
    if (answer) render(true);
    else {
      title.textContent = 'Hasil proyek'; status.textContent = 'Menunggu hasil';
      frame.hidden = true; empty.hidden = false;
      empty.innerHTML = '<div class="preview-empty-icon">✦</div><h2>Hasil buatan AI tampil di sini</h2><p>Pratinjau akan diperbarui otomatis saat kode dibuat.</p>';
      lastRendered = '';
    }
  };
  refresh.onclick = () => { if (source) { lastRendered = ''; render(true); } };
  chatTab?.addEventListener('click', () => setMobileView('chat'));
  previewTab?.addEventListener('click', () => setMobileView('preview'));
  window.CodePreview = { show, hide, update, restore, setMobileView };
})();
