// Original NBA 2K27 recording, restricted to source 00:00–00:22.
// The existing dashboard supplies Play/navigation; no game interface is invented.
const video=document.querySelector('video'),stage=document.querySelector('#stage');
const music=new Audio(),click=new Audio(),graph={start:0,end:22,analyzedInterval:[0,22],fps:'60000/1001',lastFrame:1318};
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const mediaChoices=[
 {id:'av1',codec:'original AV1/Opus HDR',url:'videos/original.mp4',type:'video/mp4; codecs="av01.0.09M.10, opus"'},
 {id:'hevc',codec:'HEVC Main10 HDR/AAC',url:'videos/compatibility.mp4',type:'video/mp4; codecs="hvc1.2.4.L123.B0, mp4a.40.2"'},
 {id:'h264',codec:'H264/AAC SDR compatibility',url:'videos/compatibility-h264.mp4',type:'video/mp4; codecs="avc1.64002A, mp4a.40.2"'}
];
const choices=(ios?mediaChoices.slice(1):mediaChoices).filter(m=>m.id==='h264'||video.canPlayType(m.type));
const state={screen:'opening',mode:'preparing',sourceTime:graph.start,disposed:false};
const stats={codec:null,codecAttempts:[],recoveries:[],errors:[],waits:[],firstFrame:null,presented:0};
const controller=new AbortController();
let coveredStyle=null,frameTicket=0,rafTicket=0,stopTimer=0,unlocked=false,padStart=false,selected=-1,starting=false;
let referenceImage=null,referenceReady=null;
function prepareReference(){if(choices[selected]?.id!=='h264'||referenceImage)return;referenceImage=new Image();referenceImage.src='frames/stop-sdr.webp';referenceReady=referenceImage.decode();referenceReady.catch(()=>{});}
async function freezeReferenceFrame(sourceFrame,sourceTime){
 if(choices[selected]?.id!=='h264')return {sourceFrame,sourceTime,method:'native HDR'};
 if(sourceFrame!==994)throw new Error('Unsupported reference frame');prepareReference();await referenceReady;if(state.disposed)return;
 Object.assign(referenceImage.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'contain',pointerEvents:'none'});document.querySelector('#plane').append(referenceImage);
 return stats.referenceFreeze={sourceFrame,sourceTime,method:'lossless frame from H264 compatibility video',src:referenceImage.currentSrc};
}
if(parent!==window&&window.frameElement?.id==='browser-game'){coveredStyle=document.createElement('style');coveredStyle.textContent='body:has(>iframe#browser-game[src*="/simulations/nba-2k27/"]:not([hidden]):not([style*="opacity: 0"]))>#app{content-visibility:hidden}';parent.document.head.append(coveredStyle);}
function unlockAudio(trusted=false){if(ios&&!trusted&&!navigator.userActivation?.isActive)return;unlocked=true;video.muted=false;if(video.paused&&state.mode==='playing')video.play().catch(()=>{});}
function wait(event){return new Promise((resolve,reject)=>{const done=()=>{clean();resolve();},fail=()=>{clean();reject(new Error(video.error?.message||event+' timeout'));},cancel=()=>{clean();reject(new DOMException('Disposed','AbortError'));},clean=()=>{clearTimeout(timer);video.removeEventListener(event,done);video.removeEventListener('error',fail);controller.signal.removeEventListener('abort',cancel);};const timer=setTimeout(fail,20000);video.addEventListener(event,done,{once:true});video.addEventListener('error',fail,{once:true});controller.signal.addEventListener('abort',cancel,{once:true});});}
function finish(){if(state.disposed||state.screen==='end')return;clearTimeout(stopTimer);video.pause();state.screen='end';state.mode='state';state.sourceTime=22;if(Math.abs(video.currentTime-22)>.00001)video.currentTime=22;}
function frame(_now,m){if(state.disposed)return;stats.presented++;if(state.mode==='playing'){stats.firstFrame??=performance.now();state.sourceTime=Math.min(m.mediaTime,22);state.screen=m.mediaTime<20.3?'opening':'lobby';if(m.mediaTime>=1318*1001/60000-.001){clearTimeout(stopTimer);stopTimer=setTimeout(()=>{if(!video.paused&&state.mode==='playing')finish();},Math.max(0,(22-video.currentTime)*1000));}}frameTicket=video.requestVideoFrameCallback?.(frame);}
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});else video.webkitEnterFullscreen?.();}
function input(action){if(!state.disposed&&action==='fullscreen')fullscreen();}
function poll(){if(state.disposed)return;if(state.mode==='playing'&&video.currentTime>=22)finish();const pad=navigator.getGamepads?.()?.find(Boolean),pressed=!!pad?.buttons[9]?.pressed;if(pad?.buttons.some(b=>b.pressed))unlockAudio();if(pressed&&!padStart)fullscreen();padStart=pressed;rafTicket=requestAnimationFrame(poll);}
stage.addEventListener('pointerdown',e=>unlockAudio(e.isTrusted),{passive:true,signal:controller.signal});stage.addEventListener('dblclick',fullscreen,{signal:controller.signal});window.addEventListener('keydown',e=>{if(['Home','F1','Backquote'].includes(e.code))return;unlockAudio(e.isTrusted);if(e.code==='KeyF'&&!e.repeat){e.preventDefault();fullscreen();}},{signal:controller.signal});
video.addEventListener('ended',finish,{signal:controller.signal});video.addEventListener('waiting',()=>stats.waits.push({time:video.currentTime,at:performance.now()}),{signal:controller.signal});video.addEventListener('error',()=>{if(state.disposed||starting)return;const code=video.error?.code;if((code===3||code===4)&&selected<choices.length-1){stats.recoveries.push({codec:stats.codec,code});start(Math.min(video.currentTime,graph.end));}else stats.errors.push(video.error?.message||'Media error');},{signal:controller.signal});
if(!video.requestVideoFrameCallback)video.addEventListener('timeupdate',()=>frame(performance.now(),{mediaTime:video.currentTime}),{signal:controller.signal});
function dispose(){if(state.disposed)return;state.disposed=true;controller.abort();clearTimeout(stopTimer);cancelAnimationFrame(rafTicket);video.cancelVideoFrameCallback?.(frameTicket);coveredStyle?.remove();referenceImage?.remove();referenceImage?.removeAttribute('src');video.pause();video.removeAttribute('src');video.load();}
window.addEventListener('pagehide',dispose,{once:true});window.simulation={video,music,click,graph,state,stats,stage,input,unlockAudio,fullscreen,freezeReferenceFrame,dispose,destroy:dispose,get screen(){return state.screen;},get mode(){return state.mode;}};
frameTicket=video.requestVideoFrameCallback?.(frame);rafTicket=requestAnimationFrame(poll);
async function start(time=graph.start){
 if(starting||state.disposed)return;starting=true;state.mode='preparing';
 try{while(++selected<choices.length){const choice=choices[selected];stats.codec=choice.codec;stats.codecAttempts.push(choice.id);
  try{video.pause();const metadata=wait('loadedmetadata');video.src=choice.url;video.load();await metadata;if(time>0){const seek=wait('seeked');video.currentTime=time;await seek;}if(state.disposed)return;state.mode='playing';video.muted=!unlocked;try{await video.play();}catch(error){if(error.name!=='NotAllowedError')throw error;video.muted=true;await video.play();}prepareReference();return;
  }catch(error){if(state.disposed||error.name==='AbortError')return;const code=video.error?.code;
   // Fall back only after confirmed media/decoder incompatibility. A slow
   // network or autoplay rejection does not discard working HDR playback.
   if((code===3||code===4||error.name==='NotSupportedError')&&selected<choices.length-1){stats.recoveries.push({codec:choice.codec,code:code||error.name});state.mode='preparing';continue;}
   stats.errors.push(String(error));return;
  }
 }}finally{starting=false;}
}
start();
