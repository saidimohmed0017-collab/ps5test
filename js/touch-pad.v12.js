// On-screen controller for phones and tablets.
// Each control feeds the launcher's own actions (input.js), the same way a
// real controller does, so focus, sounds and animations stay unchanged.
// Layout: L1/L2 and R1/R2 in the top corners, D-pad left, face buttons right,
// L and R sticks in the bottom corners, PS and Options between them.
import { externalAction, externalStick } from '/simulations/zelda/dashboard/license-compliance/24df8477c61e1ae1ba3b/js/input.js';

// Show the pad on phones and tablets only (iPhone, iPad, Android...), never on
// desktop or laptop computers, even ones with a touchscreen.
const ua = navigator.userAgent || '';
const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; // iPad in desktop mode
const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|PlayBook|BB10|IEMobile|Opera Mini/i.test(ua);
const uaDataMobile = navigator.userAgentData && navigator.userAgentData.mobile === true;
const isDesktopOS = /Windows NT|CrOS|Linux x86_64|X11/i.test(ua) && !/Android/i.test(ua);
const touchDevice = (isMobileUA || isIPadOS || uaDataMobile) && !isDesktopOS
  && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
if (touchDevice && !document.getElementById('touch-pad')) mount();

function mount() {
  const style = document.createElement('style');
  style.textContent = `
#touch-pad{position:fixed;inset:0;pointer-events:none;z-index:2147483000;
 --tp:clamp(32px,9.2vh,50px);--gap:clamp(3px,1vh,7px);--stick:calc(var(--tp)*2.5);
 --sl:max(14px,env(safe-area-inset-left));--sr:max(14px,env(safe-area-inset-right));--sb:max(10px,env(safe-area-inset-bottom));--st:max(8px,env(safe-area-inset-top));
 font-family:"SST",system-ui,-apple-system,Arial,sans-serif;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:opacity .2s}
#touch-pad.tp-hidden{opacity:0;visibility:hidden}
#touch-pad button,#touch-pad .tp-stick{pointer-events:auto;-webkit-tap-highlight-color:transparent;touch-action:none}
#touch-pad button{border:1.5px solid rgba(255,255,255,.4);background:rgba(14,16,24,.34);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);color:#fff;display:grid;place-items:center;padding:0;margin:0;cursor:pointer;transition:transform .08s,background .08s;box-shadow:0 2px 10px rgba(0,0,0,.25);font:inherit}
#touch-pad button.on{transform:scale(.9);background:rgba(255,255,255,.34)}
#touch-pad svg{width:46%;height:46%;overflow:visible}
.tp-shoulders{position:absolute;top:var(--st);display:grid;gap:var(--gap);grid-auto-rows:calc(var(--tp)*.72)}
.tp-shoulders.l{left:var(--sl)}.tp-shoulders.r{right:var(--sr)}
#touch-pad .tp-shoulders button{width:calc(var(--tp)*1.7);border-radius:10px;font-size:calc(var(--tp)*.38);font-weight:600;letter-spacing:.02em}
.tp-dpad,.tp-face{position:absolute;bottom:calc(var(--sb) + var(--stick) + var(--gap)*2);display:grid;grid-template-columns:repeat(3,var(--tp));grid-template-rows:repeat(3,var(--tp))}
.tp-dpad{left:calc(var(--sl) + (var(--stick) - var(--tp)*3)/2)}
.tp-face{right:calc(var(--sr) + (var(--stick) - var(--tp)*3)/2);gap:calc(var(--gap)*.6)}
.tp-dpad button{border-radius:7px}
.tp-face button{border-radius:50%}
.tp-up{grid-area:1/2}.tp-left{grid-area:2/1}.tp-right{grid-area:2/3}.tp-down{grid-area:3/2}
.tp-tri{grid-area:1/2}.tp-sq{grid-area:2/1}.tp-cir{grid-area:2/3}.tp-cross{grid-area:3/2}
.tp-tri svg{stroke:#ffd27a}.tp-sq svg{stroke:#7aa8ff}.tp-cir svg{stroke:#ff6b6b}.tp-cross svg{stroke:#7ef0a2}
.tp-stick{position:absolute;bottom:var(--sb);width:var(--stick);height:var(--stick);border-radius:50%;border:1.5px solid rgba(255,255,255,.4);background:rgba(14,16,24,.3);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);box-sizing:border-box;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.tp-stick.l{left:var(--sl)}.tp-stick.r{right:var(--sr)}
.tp-stick::before,.tp-stick::after{content:"";position:absolute;inset:8%;border-radius:50%;background:
 radial-gradient(circle,rgba(255,255,255,.55) 0 2px,transparent 2.5px) 50% 0/6px 6px no-repeat,
 radial-gradient(circle,rgba(255,255,255,.55) 0 2px,transparent 2.5px) 50% 100%/6px 6px no-repeat,
 radial-gradient(circle,rgba(255,255,255,.55) 0 2px,transparent 2.5px) 0 50%/6px 6px no-repeat,
 radial-gradient(circle,rgba(255,255,255,.55) 0 2px,transparent 2.5px) 100% 50%/6px 6px no-repeat}
.tp-stick::after{display:none}
.tp-knob{position:absolute;left:50%;top:50%;width:54%;height:54%;margin:-27% 0 0 -27%;border-radius:50%;border:1.5px solid rgba(255,255,255,.55);background:rgba(60,64,78,.55);display:grid;place-items:center;font-size:calc(var(--tp)*.42);font-weight:600;color:#fff;transition:transform .12s;box-sizing:border-box}
.tp-stick.on .tp-knob{transition:none;background:rgba(255,255,255,.28)}
.tp-ps,.tp-opt{position:absolute;bottom:var(--sb);height:calc(var(--tp)*.78)}
.tp-ps{left:calc(var(--sl) + var(--stick) + var(--gap)*3);width:calc(var(--tp)*1.35);border-radius:99px;font-size:calc(var(--tp)*.38)!important;font-weight:600!important}
.tp-opt{right:calc(var(--sr) + var(--stick) + var(--gap)*3);width:calc(var(--tp)*1.35);border-radius:99px}
@media (orientation:portrait){#touch-pad{display:none}}
`;
  document.head.append(style);

  const arrow = (r) => `<svg viewBox="0 0 24 24" fill="#fff" style="transform:rotate(${r}deg)"><path d="M12 6l7 9H5z"/></svg>`;
  const face = {
    tri: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4"><path d="M12 4l8.5 14.5h-17z" stroke-linejoin="round"/></svg>',
    sq: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4"><rect x="5" y="5" width="14" height="14" rx="1"/></svg>',
    cir: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4"><circle cx="12" cy="12" r="7.5"/></svg>',
    cross: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.8" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  };
  const menu = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h14"/></svg>';

  const pad = document.createElement('div');
  pad.id = 'touch-pad';
  pad.setAttribute('aria-hidden', 'true');
  pad.innerHTML = `
<div class="tp-shoulders l"><button data-a="l1">L1</button><button data-a="l2">L2</button></div>
<div class="tp-shoulders r"><button data-a="r1">R1</button><button data-a="r2">R2</button></div>
<div class="tp-dpad">
  <button class="tp-up" data-a="up">${arrow(0)}</button>
  <button class="tp-left" data-a="left">${arrow(-90)}</button>
  <button class="tp-right" data-a="right">${arrow(90)}</button>
  <button class="tp-down" data-a="down">${arrow(180)}</button>
</div>
<div class="tp-face">
  <button class="tp-tri" data-a="y">${face.tri}</button>
  <button class="tp-sq" data-a="x">${face.sq}</button>
  <button class="tp-cir" data-a="back">${face.cir}</button>
  <button class="tp-cross" data-a="confirm">${face.cross}</button>
</div>
<div class="tp-stick l" data-stick="l"><div class="tp-knob">L</div></div>
<div class="tp-stick r" data-stick="r"><div class="tp-knob">R</div></div>
<button class="tp-ps" data-a="guide">PS</button>
<button class="tp-opt" data-a="options">${menu}</button>`;

  const REPEAT = new Set(['up', 'down', 'left', 'right']);
  const fire = (action, repeat = false) => {
    // The full-screen guide (iPhone) closes with any button.
    if (document.getElementById('fs-guide')) { window.GameSimuFullscreenGuide?.close(); return; }
    externalAction(action, repeat ? { repeat: true, kind: 'ps' } : { kind: 'ps' });
  };
  const buzz = () => { try { navigator.vibrate?.(8); } catch {} };

  /* Buttons ------------------------------------------------------------ */
  const held = new Map();
  const release = (btn) => {
    const h = held.get(btn);
    if (!h) return;
    clearTimeout(h.delay);
    clearInterval(h.every);
    held.delete(btn);
    btn.classList.remove('on');
  };

  /* Sticks: L moves like the D-pad, R drives the launcher's right stick ---- */
  const sticks = new Map(); // pointerId -> state
  function stickMove(st, x, y) {
    const r = st.el.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = (x - (r.left + radius)) / radius;
    let dy = (y - (r.top + radius)) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    st.knob.style.transform = `translate(${dx * radius * 0.5}px, ${dy * radius * 0.5}px)`;
    if (st.side === 'r') { externalStick(dx, dy); return; }
    const mag = Math.hypot(dx, dy);
    const dir = mag < 0.45 ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (dir === st.dir) return;
    clearTimeout(st.delay);
    clearInterval(st.every);
    st.dir = dir;
    if (!dir) return;
    buzz();
    fire(dir);
    st.delay = setTimeout(() => { st.every = setInterval(() => fire(dir, true), 130); }, 380);
  }
  function stickEnd(id) {
    const st = sticks.get(id);
    if (!st) return;
    sticks.delete(id);
    clearTimeout(st.delay);
    clearInterval(st.every);
    st.el.classList.remove('on');
    st.knob.style.transform = '';
    if (st.side === 'r') externalStick(0, 0);
  }

  window.addEventListener('pointerdown', (e) => {
    const stick = e.target.closest?.('#touch-pad .tp-stick');
    const btn = !stick && e.target.closest?.('#touch-pad button[data-a]');
    if (!stick && !btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (window.GameSimuOrientation?.blocked) return;
    (stick || btn).setPointerCapture?.(e.pointerId);
    if (stick) {
      const st = { el: stick, knob: stick.firstElementChild, side: stick.dataset.stick, dir: null };
      sticks.set(e.pointerId, st);
      stick.classList.add('on');
      stickMove(st, e.clientX, e.clientY);
      return;
    }
    const action = btn.dataset.a;
    btn.classList.add('on');
    buzz();
    fire(action);
    const h = {};
    if (REPEAT.has(action)) h.delay = setTimeout(() => { h.every = setInterval(() => fire(action, true), 110); }, 380);
    held.set(btn, h);
  }, true);
  window.addEventListener('pointermove', (e) => {
    const st = sticks.get(e.pointerId);
    if (!st) return;
    e.preventDefault();
    e.stopPropagation();
    stickMove(st, e.clientX, e.clientY);
  }, true);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    window.addEventListener(name, (e) => {
      if (sticks.has(e.pointerId)) { e.stopPropagation(); stickEnd(e.pointerId); return; }
      const btn = e.target.closest?.('#touch-pad button[data-a]');
      if (btn) { e.stopPropagation(); release(btn); }
    }, true);
  }
  // Keep touches on the pad from reaching the launcher's own touch handling.
  for (const name of ['click', 'touchstart', 'touchmove', 'touchend', 'contextmenu']) {
    window.addEventListener(name, (e) => {
      if (e.target.closest?.('#touch-pad button, #touch-pad .tp-stick')) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }
    }, { capture: true, passive: false });
  }
  const releaseAll = () => { [...held.keys()].forEach(release); [...sticks.keys()].forEach(stickEnd); };
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', releaseAll);

  // Hidden during the boot screens' first frames and while a game page is open
  // (game pages have their own Back button).
  const sync = () => {
    const hide = (document.body.classList.contains('booting') && !document.body.classList.contains('views-ready'))
      || !!window.browserGameSession?.active;
    pad.classList.toggle('tp-hidden', hide);
    if (hide) releaseAll();
  };
  setInterval(sync, 300);
  sync();
  document.body.append(pad);
}
