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
// Basic browser-UI deterrents only. Secrets and privileged logic do not belong here.
(()=>{
 'use strict';
 const installed=Symbol.for('gamesimu.clientDeterrents.v1');
 function install(w){
  try{
   if(/^\/validation(?:\/|$)/.test(w.location.pathname)||w[installed])return;
   w[installed]=true;
   w.addEventListener('contextmenu',e=>{e.preventDefault();},{capture:true,passive:false});
   w.addEventListener('keydown',e=>{
    const key=(e.key||'').toLowerCase(),code=e.code||'';
    const ctrl=e.ctrlKey&&!e.altKey&&!e.metaKey;
    const source=ctrl&&!e.shiftKey&&(key==='u'||code==='KeyU');
    const tools=ctrl&&e.shiftKey&&(['i','j','c'].includes(key)||['KeyI','KeyJ','KeyC'].includes(code));
    if(key==='f12'||code==='F12'||source||tools){e.preventDefault();e.stopImmediatePropagation();}
   },{capture:true,passive:false});
   // Local preview support; production also installs this before each game script.
   const watched=new WeakSet();
   function watch(frame){
    if(!frame||frame.id!=='browser-game'||watched.has(frame))return;
    const url=new URL(frame.getAttribute('src')||'',w.location.href);
    if(url.origin!==w.location.origin||!url.pathname.startsWith('/simulations/'))return;
    watched.add(frame);frame.addEventListener('load',()=>{try{install(frame.contentWindow);}catch{}});
    try{install(frame.contentWindow);}catch{}
   }
   w.document.querySelectorAll('iframe#browser-game').forEach(watch);
   new w.MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes){if(node.nodeType!==1)continue;if(node.matches?.('iframe#browser-game'))watch(node);node.querySelectorAll?.('iframe#browser-game').forEach(watch);}}).observe(w.document.documentElement,{childList:true,subtree:true});
  }catch{}
 }
 install(window);
})();
