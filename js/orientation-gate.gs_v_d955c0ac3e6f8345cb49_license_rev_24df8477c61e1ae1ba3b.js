/*! GameSimu upstream license preservation
PS5 Game Launcher 2.0.0-derived portions.
Source: https://github.com/arisqz/PS5-GameLauncher/tree/2.0.0
The original copyright and license notice applies to those portions.

MIT License

Copyright (c) 2026 Aris

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// Mobile-only presentation/input gate. Original game state and media stay mounted.
(()=>{
 if(window.GameSimuOrientation)return;
 const mobile=!!navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod|IEMobile|Opera Mini/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(!mobile)return;
 const script=new URL(document.currentScript.src),art=new URL('../assets/orientation/large.jpg',script);
 if(script.searchParams.has('gs_v'))art.searchParams.set('gs_v',script.searchParams.get('gs_v'));
 let parentGate=null;try{if(top!==window)parentGate=top.GameSimuOrientation||null;}catch{}
 const change='gamesimu-orientation-change',pending=new Set(),known=new Set(),seen=new WeakSet(),inert=new Map();
 const play=HTMLMediaElement.prototype.play,pause=HTMLMediaElement.prototype.pause;
 let blocked=false,dialog=null,bodyObserver=null,releasePad=false;
 function portrait(){const type=screen.orientation?.type;if(type)return type.startsWith('portrait');if(typeof window.orientation==='number')return Math.abs(window.orientation)!==90;return matchMedia('(orientation: portrait)').matches;}
 const isBlocked=()=>parentGate?parentGate.blocked:blocked;
 function remember(el){if(!seen.has(el)){seen.add(el);known.add(new WeakRef(el));}}
 HTMLMediaElement.prototype.play=function(...args){remember(this);if(isBlocked()){pending.add(this);return Promise.resolve();}pending.delete(this);return play.apply(this,args);};
 HTMLMediaElement.prototype.pause=function(...args){pending.delete(this);return pause.apply(this,args);};
 document.addEventListener('play',e=>{const el=e.target;if(!(el instanceof HTMLMediaElement))return;remember(el);if(isBlocked()){pending.add(el);pause.call(el);}},true);
 const rawPads=navigator.getGamepads?.bind(navigator);
 if(rawPads)try{Object.defineProperty(navigator,'getGamepads',{configurable:true,value(){const pads=rawPads();if(isBlocked()){releasePad=true;return [];}if(releasePad){if([...pads].some(p=>p&&(p.buttons.some(b=>b.pressed)||p.axes.some(a=>Math.abs(a)>.25))))return [];releasePad=false;}return pads;}});}catch{}
 const block=e=>{if(!isBlocked())return;e.preventDefault();e.stopImmediatePropagation();};
 for(const name of ['keydown','keyup','click','dblclick','pointerdown','pointerup','touchstart','touchmove','touchend','wheel'])window.addEventListener(name,block,{capture:true,passive:false});
 function pauseMedia(){for(const el of document.querySelectorAll('video,audio'))remember(el);for(const ref of known){const el=ref.deref();if(!el){known.delete(ref);continue;}if(!el.paused&&!el.ended){pending.add(el);pause.call(el);}}}
 function resumeMedia(){const queued=[...pending];pending.clear();for(const el of queued)if(!el.ended&&(el.currentSrc||el.src||el.srcObject))el.play().catch(()=>{});}
 function isolate(){if(!document.body||!dialog)return;for(const el of document.body.children){if(el===dialog||el.contains(dialog)||el===document.fullscreenElement||['SCRIPT','STYLE','LINK'].includes(el.tagName)){if(inert.has(el)){el.inert=inert.get(el);inert.delete(el);}continue;}if(!inert.has(el))inert.set(el,el.inert);el.inert=true;}}
 function restore(){for(const[el,value]of inert)el.inert=value;inert.clear();}
 const style=document.createElement('style');style.textContent=`
 html[data-gamesimu-portrait]:not([data-gamesimu-orientation-mounted]) body{visibility:hidden!important}
 #gamesimu-orientation-gate{visibility:visible!important;position:fixed;inset:0;margin:0;border:0;outline:0;padding:24px;box-sizing:border-box;width:100vw;height:100vh;width:100dvw;height:100dvh;max-width:none;max-height:none;background:rgba(6,9,18,.3);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;text-align:center;overflow:hidden;z-index:2147483647;touch-action:none;overscroll-behavior:none;box-shadow:none;font-family:ConsoleSST,"SST",system-ui,-apple-system,"Segoe UI",Arial,sans-serif}
 #gamesimu-orientation-gate:not([open]){display:none!important}
 #gamesimu-orientation-gate::backdrop{background:transparent}
 #gamesimu-orientation-gate .rotate-icon{width:min(132px,34vw);height:auto;overflow:visible;filter:drop-shadow(0 2px 10px rgba(0,0,0,.45));pointer-events:none}
 #gamesimu-orientation-gate .rotate-device{transform-box:fill-box;transform-origin:center;animation:gamesimu-phone-turn 2.6s cubic-bezier(.65,0,.35,1) infinite}
 #gamesimu-orientation-gate .rotate-arrow{opacity:.9;animation:gamesimu-arrow 2.6s ease-in-out infinite}
 #gamesimu-orientation-gate .rotate-title{margin:0;font-size:clamp(19px,5.4vw,26px);font-weight:500;letter-spacing:.01em;text-shadow:0 1px 8px rgba(0,0,0,.55)}
 #gamesimu-orientation-gate .rotate-text{margin:0;max-width:300px;font-size:clamp(14px,3.9vw,16px);line-height:1.4;color:rgba(255,255,255,.86);text-shadow:0 1px 6px rgba(0,0,0,.55)}
 @keyframes gamesimu-phone-turn{0%,18%{transform:rotate(0deg)}52%,84%{transform:rotate(-90deg)}100%{transform:rotate(0deg)}}
 @keyframes gamesimu-arrow{0%,15%{opacity:0}35%,75%{opacity:.9}100%{opacity:0}}
 @media (prefers-reduced-motion:reduce){#gamesimu-orientation-gate .rotate-device,#gamesimu-orientation-gate .rotate-arrow{animation:none}}
 `;document.head.append(style);
 function render(){document.documentElement.toggleAttribute('data-gamesimu-portrait',blocked);if(!dialog)return;
  const full=document.fullscreenElement;let delegated=false;try{delegated=full?.tagName==='IFRAME'&&!!full.contentWindow.GameSimuOrientation;}catch{}
  if(full&&full.tagName!=='IFRAME'&&!full.contains(dialog)){if(dialog.open)dialog.close();full.append(dialog);}else if(!full&&dialog.parentElement!==document.body){if(dialog.open)dialog.close();document.body.append(dialog);}
  if(blocked){isolate();if(delegated){if(dialog.open)dialog.close();}else if(!dialog.open)dialog.showModal();}else{restore();if(dialog.open)dialog.close();}
 }
 function update(){const next=parentGate?parentGate.blocked:portrait();if(next===blocked){render();return;}blocked=next;render();window.dispatchEvent(new Event(change));if(blocked)pauseMedia();else resumeMedia();}
 function mount(){if(!document.body||dialog)return;dialog=document.createElement('dialog');dialog.id='gamesimu-orientation-gate';dialog.setAttribute('aria-label','Rotate your phone to landscape');dialog.setAttribute('aria-modal','true');dialog.setAttribute('closedby','none');dialog.tabIndex=-1;
  dialog.innerHTML='<svg class="rotate-icon" viewBox="-8 -8 136 136" aria-hidden="true" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"><g class="rotate-device"><rect x="41" y="20" width="38" height="70" rx="7" stroke-width="4.5"/><line x1="55" y1="81" x2="65" y2="81" stroke-width="4"/></g><g class="rotate-arrow" stroke-width="4"><path d="M101 26a50 50 0 0 1 4 50"/><path d="M98 70l7 7 5-9"/><path d="M19 84a50 50 0 0 1-4-50"/><path d="M22 40l-7-7-5 9"/></g></svg><p class="rotate-title">Rotate your phone</p><p class="rotate-text">Turn your phone sideways (landscape) to use the launcher.</p>';
  
  dialog.addEventListener('cancel',e=>e.preventDefault());dialog.addEventListener('close',()=>{if(blocked)queueMicrotask(render);});document.body.append(dialog);
  bodyObserver=new MutationObserver(()=>{if(blocked)isolate();});bodyObserver.observe(document.body,{childList:true});render();document.documentElement.setAttribute('data-gamesimu-orientation-mounted','');
 }
 const refresh=()=>{parentGate?.refresh();update();};
 window.GameSimuOrientation=Object.freeze({get blocked(){return isBlocked();},refresh});
 if(parentGate)top.addEventListener(change,update);
 for(const name of ['resize','orientationchange','pageshow'])window.addEventListener(name,refresh);
 screen.orientation?.addEventListener?.('change',refresh);
 document.addEventListener('fullscreenchange',render);
 window.addEventListener('pagehide',e=>{if(e.persisted)return;if(parentGate)top.removeEventListener(change,update);bodyObserver?.disconnect();pending.clear();known.clear();inert.clear();});
 update();if(document.body)mount();else{const boot=new MutationObserver(()=>{if(document.body){boot.disconnect();mount();}});boot.observe(document.documentElement,{childList:true});}
})();
