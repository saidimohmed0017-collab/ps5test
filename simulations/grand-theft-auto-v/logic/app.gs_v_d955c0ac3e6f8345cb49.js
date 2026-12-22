// Owner-approved flow: existing dashboard Play -> original startup -> recorded
// driving/fighting. There are no fabricated menus, hotspots or gameplay inputs.
const base=new URL('../',import.meta.url),stage=document.querySelector('#stage'),video=document.querySelector('#footage'),still=document.querySelector('#held-frame');
const graph=await fetch(new URL('assets/graph.json',base),{priority:'high'}).then(r=>{if(!r.ok)throw new Error('Recording manifest unavailable');return r.json();});
const music=new Audio(),click=new Audio();music.preload=click.preload='none';
const stats={ready:null,firstPoster:null,firstFrame:null,started:null,ended:null,errors:[],waits:[],frameGaps:[],frames:0,fullscreen:[],bufferSamples:[]};
let unlocked=false,disposed=false,ended=false,lastPresentation=null,callback=null,endFrame=null,endingJob=null,lastBufferSample=0;
// Only this opaque game iframe skips the fully covered dashboard paint work.
// The selector automatically stops applying on Home, close or iframe removal.
if(window.parent!==window&&window.frameElement?.id==='browser-game'){
 const d=window.parent.document;
 if(!d.getElementById('gtav-covered-surface')){const s=d.createElement('style');s.id='gtav-covered-surface';s.textContent='body:has(>iframe#browser-game[src*="/simulations/grand-theft-auto-v/"]:not([hidden]))>#app{content-visibility:hidden}';d.head.append(s);}
}
function unlockAudio(){unlocked=true;video.muted=false;}
function sourceTime(){return video.currentTime+graph.sourceKeyframe-graph.videoStart;}
function phase(){if(ended)return'complete';return graph.phases.find(p=>sourceTime()>=p.start&&sourceTime()<p.end)?.name||'startup';}
async function decodeFrame(name){const im=new Image();im.decoding='async';im.fetchPriority=name==='opening'?'high':'low';im.src=new URL(graph.states[name].file,base);await im.decode();return im;}
function waitFor(name){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{clean();reject(new Error(name+' timed out'));},20000);const done=()=>{clean();resolve();};const fail=()=>{clean();reject(new Error(video.error?.message||'Recording could not load'));};function clean(){clearTimeout(timer);video.removeEventListener(name,done);video.removeEventListener('error',fail);}video.addEventListener(name,done,{once:true});video.addEventListener('error',fail,{once:true});});}
function action(name){if(name==='fullscreen'){const p=document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen?.();p?.catch(e=>stats.errors.push(String(e)));}}
function predecodeEnd(){if(endingJob)return;endingJob=decodeFrame('ending').then(im=>endFrame=im).catch(e=>stats.errors.push(String(e)));}
async function finish(){if(ended||disposed)return;ended=true;stats.ended=performance.now();video.pause();predecodeEnd();await endingJob;if(disposed||!endFrame)return;still.src=endFrame.src;still.hidden=false;}
function presented(now,metadata){
 if(disposed)return;
 // Use the HTML media clock for boundaries; Firefox rVFC timestamp behavior can
 // differ for remuxed tracks. No pre-roll frame is ever allowed through the hold.
 if(video.currentTime<graph.lead-1/120){callback=video.requestVideoFrameCallback(presented);return;}
 if(stats.firstFrame===null){stats.firstFrame=performance.now();still.hidden=true;still.removeAttribute('src');}
 stats.frames++;
 if(lastPresentation!==null&&!video.paused){const gap=now-lastPresentation;if(gap>35){stats.frameGaps.push({ms:gap,sourceTime:sourceTime()});if(stats.frameGaps.length>512)stats.frameGaps.shift();}}lastPresentation=now;
 if(now-lastBufferSample>1000){lastBufferSample=now;stats.bufferSamples.push({sourceTime:sourceTime(),buffered:[...Array(video.buffered.length)].map((_,i)=>[video.buffered.start(i),video.buffered.end(i)])});if(stats.bufferSamples.length>120)stats.bufferSamples.shift();}
 if(graph.stop-video.currentTime<3)predecodeEnd();
 // Let the native ended event include the source's final Opus packet tail.
 if(video.ended)return;
 callback=video.requestVideoFrameCallback(presented);
}
function destroy(){if(disposed)return;disposed=true;if(callback!==null)video.cancelVideoFrameCallback(callback);for(const m of [video,music,click]){m.pause();m.removeAttribute('src');m.load();}still.removeAttribute('src');endFrame=null;}
video.addEventListener('pause',()=>{lastPresentation=null;});
video.addEventListener('waiting',()=>{if(stats.firstFrame!==null&&!video.paused)stats.waits.push({sourceTime:sourceTime(),at:performance.now(),readyState:video.readyState});});
video.addEventListener('error',()=>{if(!disposed)stats.errors.push(video.error?.message||'Media error');});
video.addEventListener('ended',finish);
document.addEventListener('pointerdown',unlockAudio,{capture:true});
document.addEventListener('keydown',e=>{if(e.key==='f'||e.key==='F'){e.preventDefault();unlockAudio();if(!e.repeat)action('fullscreen');}});
stage.addEventListener('dblclick',()=>action('fullscreen'));
document.addEventListener('fullscreenchange',()=>stats.fullscreen.push({active:!!document.fullscreenElement,time:performance.now()}));
window.addEventListener('pagehide',destroy,{once:true});
// The first original 4K frame is the only startup image. No artwork/poster,
// console screenshot, spinner, label or separate launch button is introduced.
let opening=await decodeFrame('opening');still.src=opening.src;still.hidden=false;stats.firstPoster=performance.now();opening=null;
window.simulation={ready:true,input:{action,destroy},stage,video,music,click,unlockAudio,performance:stats,reference:graph,get screen(){return phase();},get state(){return{sourceTime:sourceTime(),phase:phase(),ended};},get resources(){return{videoElements:1,videoDecoders:1,decodedImages:still.hidden?(endFrame?1:0):1,videoBlobPrefetches:0};}};
stats.ready=performance.now();
try{
 const loaded=waitFor('loadedmetadata');video.src=new URL(graph.video,base);video.preload='metadata';video.load();await loaded;if(disposed)throw new Error('Closed');
 const sought=waitFor('seeked');video.currentTime=graph.lead;await sought;if(disposed)throw new Error('Closed');
 video.muted=!unlocked;callback=video.requestVideoFrameCallback(presented);
 await video.play().catch(()=>{video.muted=true;return video.play();});stats.started=performance.now();
}catch(e){if(!disposed)stats.errors.push(String(e));}
