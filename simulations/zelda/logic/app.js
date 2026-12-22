// Original Zelda recording, restricted to source 00:00–00:56.
// The existing dashboard supplies Play/navigation; no game interface is invented.
const video=document.querySelector('video'),held=document.querySelector('#held-frame'),stage=document.querySelector('#stage');
const music=new Audio(),click=new Audio(),graph={start:0,end:56,analyzedInterval:[0,56],fps:'60000/1001',lastFrame:3356};
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const compatible=ios||!video.canPlayType('video/mp4; codecs="av01.0.13M.08, opus"');
const state={screen:'opening',mode:'preparing',sourceTime:graph.start,disposed:false};
const stats={codec:compatible?'H264/AAC':'original AV1/Opus',errors:[],waits:[],firstFrame:null,presented:0};
const controller=new AbortController(),endImage=new Image();endImage.src='frames/end.png';endImage.decode().catch(()=>{});
let coveredStyle=null,frameTicket=0,rafTicket=0,stopTimer=0,unlocked=false,padStart=false;
if(parent!==window&&window.frameElement?.id==='browser-game'){coveredStyle=document.createElement('style');coveredStyle.textContent='body:has(>iframe#browser-game[src*="/simulations/zelda/"]:not([hidden]):not([style*="opacity: 0"]))>#app{content-visibility:hidden}';parent.document.head.append(coveredStyle);}
function unlockAudio(trusted=false){if(ios&&!trusted&&!navigator.userActivation?.isActive)return;unlocked=true;video.muted=false;if(video.paused&&state.mode==='playing')video.play().catch(()=>{});}
function wait(event){return new Promise((resolve,reject)=>{const done=()=>{clean();resolve();},fail=()=>{clean();reject(new Error(video.error?.message||event+' timeout'));},cancel=()=>{clean();reject(new DOMException('Disposed','AbortError'));},clean=()=>{clearTimeout(timer);video.removeEventListener(event,done);video.removeEventListener('error',fail);controller.signal.removeEventListener('abort',cancel);};const timer=setTimeout(fail,20000);video.addEventListener(event,done,{once:true});video.addEventListener('error',fail,{once:true});controller.signal.addEventListener('abort',cancel,{once:true});});}
function finish(){if(state.disposed||state.screen==='end')return;clearTimeout(stopTimer);video.pause();state.screen='end';state.mode='state';state.sourceTime=56;held.src='frames/end.png';held.hidden=false;if(Math.abs(video.currentTime-56)>.00001)video.currentTime=56;}
function frame(_now,m){if(state.disposed)return;stats.presented++;if(state.mode==='playing'){stats.firstFrame??=performance.now();state.sourceTime=Math.min(m.mediaTime,56);state.screen=m.mediaTime<12?'launcher':m.mediaTime<40?'loading':'game';held.hidden=true;if(m.mediaTime>=3356*1001/60000-.001){clearTimeout(stopTimer);stopTimer=setTimeout(()=>{if(!video.paused&&state.mode==='playing')finish();},Math.max(0,(56-video.currentTime)*1000));}}frameTicket=video.requestVideoFrameCallback?.(frame);}
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});else video.webkitEnterFullscreen?.();}
function input(action){if(!state.disposed&&action==='fullscreen')fullscreen();}
function poll(){if(state.disposed)return;if(state.mode==='playing'&&video.currentTime>=56)finish();const pad=navigator.getGamepads?.()?.find(Boolean),pressed=!!pad?.buttons[9]?.pressed;if(pad?.buttons.some(b=>b.pressed))unlockAudio();if(pressed&&!padStart)fullscreen();padStart=pressed;rafTicket=requestAnimationFrame(poll);}
stage.addEventListener('pointerdown',e=>unlockAudio(e.isTrusted),{passive:true,signal:controller.signal});stage.addEventListener('dblclick',fullscreen,{signal:controller.signal});window.addEventListener('keydown',e=>{if(['Home','F1','Backquote'].includes(e.code))return;unlockAudio(e.isTrusted);if(e.code==='KeyF'&&!e.repeat){e.preventDefault();fullscreen();}},{signal:controller.signal});
video.addEventListener('ended',finish,{signal:controller.signal});video.addEventListener('waiting',()=>stats.waits.push({time:video.currentTime,at:performance.now()}),{signal:controller.signal});video.addEventListener('error',()=>{if(!state.disposed)stats.errors.push(video.error?.message||'Media error');},{signal:controller.signal});
if(!video.requestVideoFrameCallback)video.addEventListener('timeupdate',()=>frame(performance.now(),{mediaTime:video.currentTime}),{signal:controller.signal});
function dispose(){if(state.disposed)return;state.disposed=true;controller.abort();clearTimeout(stopTimer);cancelAnimationFrame(rafTicket);video.cancelVideoFrameCallback?.(frameTicket);coveredStyle?.remove();video.pause();video.removeAttribute('src');video.load();endImage.removeAttribute('src');}
window.addEventListener('pagehide',dispose,{once:true});window.simulation={video,music,click,graph,state,stats,stage,input,unlockAudio,fullscreen,dispose,destroy:dispose,get screen(){return state.screen;},get mode(){return state.mode;}};
frameTicket=video.requestVideoFrameCallback?.(frame);rafTicket=requestAnimationFrame(poll);
// The owner-approved endpoint is the initial Home frame itself. No recorded
// button press or video playback is needed before the shared gate can run.
try{await held.decode();if(!state.disposed){state.screen='home';state.mode='state';state.sourceTime=0;stats.firstFrame=performance.now();}}catch(e){if(e.name!=='AbortError')stats.errors.push(String(e));}
