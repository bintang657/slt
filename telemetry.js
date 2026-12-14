// Heartbeat anonim SLT Web-to-App: hanya mencatat sesi website, tanpa IP atau identitas pengguna.
(() => {
  const KEY = 'slate_web_session';
  let sessionId = '';
  try {
    sessionId = sessionStorage.getItem(KEY) || '';
    if (!/^[a-f0-9]{32}$/.test(sessionId)) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      sessionId = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem(KEY, sessionId);
    }
  } catch { return; }

  let pending = false;
  async function heartbeat() {
    if (document.hidden || pending) return;
    pending = true;
    try {
      await fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
        cache: 'no-store',
        keepalive: true
      });
    } catch {}
    finally { pending = false; }
  }
  heartbeat();
  setInterval(heartbeat, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) heartbeat(); });
})();
