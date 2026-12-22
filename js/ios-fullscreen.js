// iPhone Safari has no full screen for web pages. The way to get it is to open
// the site from a Home Screen icon (it then opens without Safari's bars).
// This shows those steps when someone asks for full screen.
(() => {
  if (window.GameSimuFullscreenGuide) return;
  const shareIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
  const addIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  const playIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>';
  let box = null;
  function close() {
    if (!box) return;
    const b = box;
    box = null;
    b.classList.remove('open');
    setTimeout(() => b.remove(), 220);
    window.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) {
    if (['Escape', 'Enter', 'Backspace', ' '].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
  }
  function show() {
    if (box) return;
    if (!document.getElementById('fs-guide-style')) {
      const s = document.createElement('style');
      s.id = 'fs-guide-style';
      s.textContent = `
#fs-guide{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 16px max(12px,env(safe-area-inset-bottom));box-sizing:border-box;background:rgba(4,6,12,.45);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);opacity:0;transition:opacity .2s;font-family:"SST",system-ui,-apple-system,sans-serif;color:#fff}
#fs-guide.open{opacity:1}
#fs-guide .fs-card{width:min(440px,100%);max-height:100%;overflow:auto;background:#161c2b;border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:18px 20px 16px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
#fs-guide h2{margin:0 0 6px;font-size:19px;font-weight:500}
#fs-guide p{margin:0 0 12px;font-size:13.5px;line-height:1.4;color:rgba(255,255,255,.75)}
#fs-guide ol{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px}
#fs-guide li{display:flex;align-items:center;gap:12px;font-size:14.5px;background:rgba(255,255,255,.05);border-radius:12px;padding:9px 12px}
#fs-guide li span{flex:none;width:30px;height:30px;border-radius:8px;display:grid;place-items:center;background:rgba(255,255,255,.1);color:#7ab4ff}
#fs-guide li svg{width:20px;height:20px}
#fs-guide button{display:block;width:100%;border:0;border-radius:99px;padding:11px;font:inherit;font-size:15px;background:#fff;color:#111;cursor:pointer}
`;
      document.head.append(s);
    }
    box = document.createElement('div');
    box.id = 'fs-guide';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Play in full screen');
    box.innerHTML = `<div class="fs-card">
<h2>Play in full screen</h2>
<p>Safari on iPhone doesn't let websites go full screen. Add this page to your Home Screen: opened from there, it fills the whole screen without Safari's bars.</p>
<ol>
<li><span>${shareIcon}</span>Tap the Share button in Safari</li>
<li><span>${addIcon}</span>Choose “Add to Home Screen”, then Add</li>
<li><span>${playIcon}</span>Open the new icon on your Home Screen</li>
</ol>
<button type="button">Got it</button></div>`;
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('button')) close(); });
    window.addEventListener('keydown', onKey, true);
    document.body.append(box);
    requestAnimationFrame(() => requestAnimationFrame(() => box && box.classList.add('open')));
  }
  window.GameSimuFullscreenGuide = Object.freeze({ show, close });
})();
