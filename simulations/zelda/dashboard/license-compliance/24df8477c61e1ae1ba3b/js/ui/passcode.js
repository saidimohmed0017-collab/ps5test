// Passcode screen for the console shortcuts in Home's top bar (PS2, PS3, PS4,
// Switch). Works with touch, mouse, keyboard, a controller and the on-screen pad.
import { h } from '/simulations/zelda/dashboard/license-compliance/24df8477c61e1ae1ba3b/js/util.js';
import { sfx } from '/simulations/zelda/dashboard/license-compliance/24df8477c61e1ae1ba3b/js/sound.js';
import { mountOverlay, FocusList } from '/simulations/zelda/dashboard/license-compliance/24df8477c61e1ae1ba3b/js/ui/overlay.js';
import { mouseActive } from '/simulations/zelda/dashboard/license-compliance/24df8477c61e1ae1ba3b/js/input.js';

// The code for each shortcut. Leave a value empty ('') and no code opens it.
export const PASSCODES = { ps2: '', ps3: '', ps4: '', switch: '' };
const LENGTH = 4;

let styled = false;
function addStyle() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.pc-overlay{--k:min(11.4rem,10.6vh);--kw:min(19rem,18vh);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:calc(var(--k)*.2);background:radial-gradient(120% 90% at 15% 0%,#253350 0%,#1b2540 45%,#0c111d 100%);opacity:0;transition:opacity .2s ease-out;font-family:"SST",var(--font);color:#fff;user-select:none;-webkit-user-select:none}
.pc-overlay.open{opacity:1}
.pc-overlay.closing{opacity:0;transition:opacity .18s ease-in}
.pc-icon{width:calc(var(--k)*.62);height:calc(var(--k)*.62);border-radius:calc(var(--k)*.12);background:#000;display:grid;place-items:center;overflow:hidden;box-shadow:0 .4rem 1.6rem rgba(0,0,0,.4)}
.pc-icon svg{width:100%;height:100%}
.pc-title{font-size:calc(var(--k)*.5);font-weight:300;letter-spacing:.01em;margin-top:calc(var(--k)*.08)}
.pc-dots{display:flex;gap:calc(var(--k)*.24);margin:calc(var(--k)*.05) 0 calc(var(--k)*.2)}
.pc-dots i{width:calc(var(--k)*.22);height:calc(var(--k)*.22);border-radius:50%;border:1.5px solid rgba(255,255,255,.75);box-sizing:border-box;transition:background .12s}
.pc-dots i.on{background:#fff;border-color:#fff}
.pc-dots.err{animation:pc-shake .4s}
.pc-dots.err i{border-color:#ff6b6b}
.pc-msg{height:calc(var(--k)*.24);margin-top:calc(var(--k)*-.2);font-size:calc(var(--k)*.17);color:#ff8d8d}
@keyframes pc-shake{0%,100%{transform:none}20%{transform:translateX(-1.2rem)}40%{transform:translateX(1.2rem)}60%{transform:translateX(-.8rem)}80%{transform:translateX(.6rem)}}
.pc-pad{display:grid;grid-template-columns:repeat(3,var(--kw));grid-auto-rows:var(--k);gap:calc(var(--k)*.1)}
.pc-key{border:0;border-radius:calc(var(--k)*.1);background:rgba(255,255,255,.07);color:#fff;font:inherit;font-size:calc(var(--k)*.32);cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.pc-key.small{font-size:calc(var(--k)*.2)}
.pc-key:active{background:rgba(255,255,255,.2)}
.pc-key svg{width:calc(var(--k)*.32);height:calc(var(--k)*.32)}
.pc-back{display:flex;align-items:center;gap:calc(var(--k)*.18);margin-top:calc(var(--k)*.25);font-size:calc(var(--k)*.2);border:0;background:none;color:#fff;font-family:inherit;cursor:pointer;padding:.6rem 1.2rem;border-radius:99px}
.pc-back b{width:calc(var(--k)*.2);height:calc(var(--k)*.2);border:1.5px solid #fff;border-radius:50%;box-sizing:border-box}
`;
  document.head.append(s);
}

const BACKSPACE = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"><path d="M8 5h12v14H8l-6-7z"/><path d="M11 9l6 6M17 9l-6 6"/></svg>';

/** Opens the passcode screen. Resolves true when the right code is entered, false on Back. */
export function passcodeDialog({ id, name, iconHtml }) {
  addStyle();
  return new Promise((resolve) => {
    let code = '';
    const dots = h('div', { class: 'pc-dots' }, ...Array.from({ length: LENGTH }, () => h('i')));
    const msg = h('div', { class: 'pc-msg' });
    const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'del'];
    const keys = labels.map((l) =>
      h('button', { class: `pc-key fx${l === 'Clear' ? ' small' : ''}`, dataset: { k: l }, 'aria-label': l === 'del' ? 'Delete' : l, html: l === 'del' ? BACKSPACE : l })
    );
    const back = h('button', { class: 'pc-back', html: '<b></b><span>Back</span>' });
    const root = h(
      'div',
      { class: 'overlay pc-overlay', role: 'dialog', 'aria-label': `${name}: Enter Passcode` },
      h('div', { class: 'pc-icon', html: iconHtml || '' }),
      h('div', { class: 'pc-title', text: 'Enter Passcode' }),
      dots,
      msg,
      h('div', { class: 'pc-pad' }, ...keys),
      back
    );
    const nav = new FocusList(keys, { index: 4 });

    const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i < code.length));
    function press(l) {
      msg.textContent = '';
      dots.classList.remove('err');
      if (l === 'Clear') { code = ''; sfx.back?.(); }
      else if (l === 'del') { code = code.slice(0, -1); sfx.back?.(); }
      else if (code.length < LENGTH) { code += l; sfx.move?.(); }
      paint();
      if (code.length === LENGTH) setTimeout(check, 120);
    }
    function check() {
      const want = PASSCODES[id] || '';
      if (want && code === want) { sfx.yes?.(); done(true); return; }
      sfx.no?.();
      void dots.offsetWidth;
      dots.classList.add('err');
      msg.textContent = 'Incorrect passcode';
      code = '';
      setTimeout(paint, 380);
    }
    keys.forEach((b, i) => {
      b.addEventListener('mouseenter', () => mouseActive() && nav.set(i));
      b.addEventListener('click', () => { nav.set(i, { silent: true }); press(b.dataset.k); });
    });
    back.addEventListener('click', () => done(false));

    const ctl = mountOverlay(root, (action) => {
      const i = nav.index;
      const moves = { left: i % 3 ? -1 : 0, right: i % 3 < 2 ? 1 : 0, up: i >= 3 ? -3 : 0, down: i < 9 ? 3 : 0 };
      if (action in moves) { if (moves[action] && nav.set(i + moves[action])) sfx.move?.(); return true; }
      if (action === 'confirm') { press(keys[i].dataset.k); return true; }
      if (action === 'x') { press('del'); return true; }
      if (action === 'back') { done(false); return true; }
      return true;
    });
    // Typing digits on a keyboard works too.
    const onKey = (e) => {
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); press(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); press('del'); }
    };
    window.addEventListener('keydown', onKey, true);
    sfx.open?.();

    let finished = false;
    function done(ok) {
      if (finished) return;
      finished = true;
      if (!ok) sfx.back?.();
      window.removeEventListener('keydown', onKey, true);
      ctl.close();
      resolve(ok);
    }
  });
}
