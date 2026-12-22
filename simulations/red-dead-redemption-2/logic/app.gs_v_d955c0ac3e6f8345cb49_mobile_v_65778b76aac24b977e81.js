// Exact approved footage. There are no selectable in-game controls in 00–04:00.
// Native encoded VP9/Opus chunks form one continuous, independently mounted
// browser timeline; no painted menus, invented actions or page reloads.
const base=new URL('../',import.meta.url),video=document.querySelector('#footage'),stage=document.querySelector('#stage');
const definition=await fetch(new URL('assets/media.json',base)).then(r=>r.json());
const stats={requests:[],cacheHits:0,bytes:0,errors:[],firstFrame:null,appReady:null};
const cache=globalThis.caches?.open('rdr2-original-'+definition.cacheRevision).catch(()=>null)||Promise.resolve(null);
const music=new Audio(),click=new Audio();let disposed=false,unlocked=false,completed=false,pumping=false,pumpAgain=false,framePoll;
async function original(path){const url=new URL(path,base),store=await cache,hit=await store?.match(url);if(hit){stats.cacheHits++;return hit.arrayBuffer();}const response=await fetch(url,{cache:'force-cache'});if(!response.ok)throw new Error('Missing original media: '+path);store?.put(url,response.clone()).catch(()=>{});const bytes=await response.arrayBuffer();stats.bytes+=bytes.byteLength;stats.requests.push({path,bytes:bytes.byteLength,time:performance.now()});return bytes;}
const iosMovie=window.GameSimuMedia?.timeline('red-dead-redemption-2');
let source=null,url=null,tracks=[],pump=async()=>{};
if(iosMovie){video.src=iosMovie;video.preload='auto';video.muted=true;}else{
const Source=globalThis.MediaSource||globalThis.ManagedMediaSource;
if(!Source||!Object.values(definition.tracks).every(t=>Source.isTypeSupported(t.mime)))throw new Error('This browser does not support the original VP9/Opus source format.');
if(Source===globalThis.ManagedMediaSource)video.disableRemotePlayback=true;
source=new Source();url=URL.createObjectURL(source);video.src=url;video.preload='auto';video.muted=true;
await new Promise(resolve=>source.addEventListener('sourceopen',resolve,{once:true}));source.duration=240;
tracks=Object.entries(definition.tracks).map(([name,track])=>({name,...track,buffer:source.addSourceBuffer(track.mime),index:0,busy:false}));
function append(buffer,bytes){return new Promise((resolve,reject)=>{const done=()=>{buffer.removeEventListener('error',fail);resolve();},fail=()=>{buffer.removeEventListener('updateend',done);reject(new Error('Could not decode original source segment.'));};buffer.addEventListener('updateend',done,{once:true});buffer.addEventListener('error',fail,{once:true});buffer.appendBuffer(bytes);});}
await Promise.all(tracks.map(async track=>{track.buffer.appendWindowEnd=240;await append(track.buffer,await original(track.init));await append(track.buffer,await original(track.chunks[track.index++].path));}));
async function fill(track,until){
 if(track.busy||disposed)return;track.busy=true;
 try{
  const t=video.currentTime,covered=Array.from({length:track.buffer.buffered.length},(_,i)=>[track.buffer.buffered.start(i),track.buffer.buffered.end(i)]).some(([a,b])=>a<=t+.005&&b>t);
  if(!covered){const index=track.chunks.findIndex(c=>c.end>t+.0001);if(index>=0)track.index=index;}
  while(!disposed&&source.readyState==='open'&&track.index<track.chunks.length&&track.chunks[track.index].start<until){const chunk=track.chunks[track.index++];await append(track.buffer,await original(chunk.path));}
  if(!disposed&&video.currentTime>30&&!track.buffer.updating)await new Promise(resolve=>{track.buffer.addEventListener('updateend',resolve,{once:true});track.buffer.remove(0,video.currentTime-12);});
 }finally{track.busy=false;}
}
pump=async function pump(){if(pumping){pumpAgain=true;return;}if(disposed||completed||source.readyState!=='open')return;pumping=true;try{await Promise.all(tracks.map(track=>fill(track,Math.min(240,video.currentTime+(window.GameSimuMedia?.mobile?12:16)))));if(tracks.every(t=>t.index===t.chunks.length)&&source.readyState==='open')source.endOfStream();}catch(error){if(!disposed&&error.name!=='AbortError')stats.errors.push(String(error));}finally{pumping=false;if(pumpAgain){pumpAgain=false;queueMicrotask(pump);}}}
if(Source===globalThis.ManagedMediaSource||window.GameSimuMedia?.mobile){source.addEventListener('startstreaming',pump);video.addEventListener('waiting',pump);}
}
function unlockAudio(){unlocked=true;video.muted=false;}
function inputAction(name){if(name==='fullscreen')(document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()).catch(()=>{});}
document.addEventListener('pointerdown',unlockAudio,{capture:true});document.addEventListener('keydown',event=>{if(['f','F'].includes(event.key)){event.preventDefault();inputAction('fullscreen');}if(!['Home','F1','`'].includes(event.key))unlockAudio();});
video.addEventListener('timeupdate',()=>{if(video.currentTime>=240){completed=true;video.pause();}else if(!video.paused)pump();});
video.addEventListener('ended',()=>{completed=true;});
video.addEventListener('playing',pump);
video.addEventListener('seeking',pump);
if(!iosMovie)await new Promise(resolve=>{if(video.readyState>=2)return resolve();video.addEventListener('loadeddata',resolve,{once:true});});
stats.appReady=performance.now();
window.simulation={ready:true,get screen(){return completed?'complete':definition.states.find(s=>video.currentTime>=s.start&&video.currentTime<s.end)?.kind||'opening';},video,music,click,stage,unlockAudio,performance:stats,get buffered(){return tracks.map(t=>({name:t.name,index:t.index,ranges:Array.from({length:t.buffer.buffered.length},(_,i)=>[t.buffer.buffered.start(i),t.buffer.buffered.end(i)])}));},reference:{window:[0,240],dimensions:[3840,2160],fps:30,availableGameControls:[],introOnlyApproved:true},input:{action:inputAction,destroy(){disposed=true;completed=true;video.pause();video.removeAttribute('src');video.load();cancelAnimationFrame(framePoll);if(url)URL.revokeObjectURL(url);}}};
function watch(_now,metadata){if(stats.firstFrame===null){stats.firstFrame=performance.now();pump();}if(metadata.mediaTime>=240-1/30-.0005)return;framePoll=video.requestVideoFrameCallback(watch);}
if(video.requestVideoFrameCallback)framePoll=video.requestVideoFrameCallback(watch);
video.play().catch(()=>{video.muted=true;return video.play().catch(()=>{});});
