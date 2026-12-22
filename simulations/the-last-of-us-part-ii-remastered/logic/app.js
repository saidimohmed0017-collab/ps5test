// The rendered interface is the actual permitted source sequence. No menus
// are invented: the first two minutes contain a launch splash and opening cinematic.
const video=document.querySelector('video'),held=document.querySelector('#held-frame'),stage=document.querySelector('#stage');
const graph=await fetch('assets/graph.json').then(r=>r.json());
// Host media lifecycle slots; no invented ambient or click track is loaded.
const music=new Audio(),click=new Audio();
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const compatible=ios||!video.canPlayType('video/mp4; codecs="vp09.00.52.08, opus"');
const offset=compatible?graph.compatibilitySourceOffset:graph.originalSourceOffset,url=compatible?'media/game-ios.mp4':'media/game-original.mp4';
const state={screen:'opening',mode:'preparing',disposed:false};
const stats={codec:compatible?'H264/AAC':'original VP9/Opus',firstFrame:null,errors:[],waits:[],presented:0,unsupported:graph.unsupported};
let coveredStyle=null,frameTicket=0,padTicket=0,lastFullscreen=false,unlocked=false,resumeTime=graph.start,epoch=0,abort=new AbortController(),endImage=new Image();
endImage.decoding='async';
function cover(){if(parent===window||window.frameElement?.id!=='browser-game')return;coveredStyle=document.createElement('style');coveredStyle.textContent='body:has(>iframe#browser-game[src*="/simulations/the-last-of-us-part-ii-remastered/"]:not([hidden]):not([style*="opacity: 0"]))>#app{content-visibility:hidden}';parent.document.head.append(coveredStyle);}
cover();
function unlockAudio(trusted=false){if(ios&&!trusted&&!navigator.userActivation?.isActive)return;unlocked=true;video.muted=false;if(video.paused&&state.mode==='playing')video.play().catch(()=>{});}
function wait(name,signal){return new Promise((resolve,reject)=>{const clean=()=>{clearTimeout(timer);video.removeEventListener(name,done);video.removeEventListener('error',fail);signal.removeEventListener('abort',cancel);},done=()=>{clean();resolve();},fail=()=>{clean();reject(new Error(video.error?.message||name+' timed out'));},cancel=()=>{clean();reject(new DOMException('Cancelled','AbortError'));};const timer=setTimeout(fail,20000);video.addEventListener(name,done,{once:true});video.addEventListener('error',fail,{once:true});signal.addEventListener('abort',cancel,{once:true});});}
async function start(time=graph.start){const mine=++epoch;state.mode='preparing';abort.abort();abort=new AbortController();try{video.src=url;video.load();await wait('loadedmetadata',abort.signal);const target=Math.max(0,time-offset);if(target>.001){const ready=wait('seeked',abort.signal);video.currentTime=target;await ready;}if(mine!==epoch||state.disposed)return;state.mode='playing';video.muted=!unlocked;try{await video.play();}catch(e){if(e.name!=='NotAllowedError')throw e;video.muted=true;await video.play();}}catch(e){if(e.name!=='AbortError')stats.errors.push(String(e));}}
function finish(){video.pause();state.screen='end';state.mode='state';held.src='frames/end.png';held.hidden=false;}
function frame(_now,m){if(state.disposed)return;stats.presented++;const time=m.mediaTime+offset;if(state.mode==='playing'){if(stats.firstFrame===null)stats.firstFrame=performance.now();held.hidden=true;state.screen=time<graph.recap?'opening':'cinematic';if(time>=graph.end-.008)finish();if(time>110&&!endImage.src){endImage.src='frames/end.png';endImage.decode().catch(()=>{});}}frameTicket=video.requestVideoFrameCallback?.(frame);}
video.addEventListener('ended',finish);video.addEventListener('error',()=>{if(!state.disposed)stats.errors.push(video.error?.message||'media error');});video.addEventListener('waiting',()=>stats.waits.push({time:video.currentTime,at:performance.now()}));
if(!video.requestVideoFrameCallback)video.addEventListener('timeupdate',()=>frame(performance.now(),{mediaTime:video.currentTime}));
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});else video.webkitEnterFullscreen?.();}
function input(action){if(state.disposed)return;if(action==='fullscreen')fullscreen();}
function keys(e){if(['Home','F1','Backquote'].includes(e.code))return;unlockAudio(e.isTrusted);if(e.code==='KeyF'){e.preventDefault();fullscreen();}}
function trusted(e){unlockAudio(e.isTrusted);}
stage.addEventListener('pointerdown',trusted,{passive:true});window.addEventListener('keydown',keys);stage.addEventListener('dblclick',fullscreen);
function pads(){if(state.disposed)return;const p=navigator.getGamepads?.()?.find(Boolean);if(p?.buttons.some(b=>b.pressed))unlockAudio();const pressed=!!p?.buttons[9]?.pressed;if(pressed&&!lastFullscreen)fullscreen();lastFullscreen=pressed;padTicket=requestAnimationFrame(pads);}
function dispose(){if(state.disposed)return;resumeTime=video.currentTime+offset;state.disposed=true;++epoch;abort.abort();coveredStyle?.remove();coveredStyle=null;cancelAnimationFrame(padTicket);video.cancelVideoFrameCallback?.(frameTicket);video.pause();video.removeAttribute('src');video.load();endImage.removeAttribute('src');window.removeEventListener('keydown',keys);}
window.addEventListener('pagehide',dispose);window.addEventListener('pageshow',e=>{if(!e.persisted||!state.disposed)return;state.disposed=false;cover();window.addEventListener('keydown',keys);padTicket=requestAnimationFrame(pads);frameTicket=video.requestVideoFrameCallback?.(frame);if(state.screen==='end')finish();else start(resumeTime);});
window.simulation={video,music,click,state,stats,stage,graph,input,unlockAudio,fullscreen,dispose,destroy:dispose,get screen(){return state.screen;},get mode(){return state.mode;}};
frameTicket=video.requestVideoFrameCallback?.(frame);padTicket=requestAnimationFrame(pads);start();
