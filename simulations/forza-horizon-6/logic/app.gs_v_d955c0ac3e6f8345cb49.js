// The unmodified source video and exact source frames are the complete rendered interface.
const base=new URL('../',import.meta.url),video=document.querySelector('#footage'),stage=document.querySelector('#stage'),held=document.querySelector('#held-frame'),controls=document.querySelector('#controls');
const graph=await fetch(new URL('assets/graph.json',base)).then(r=>r.json());
const music=new Audio(),click=new Audio();music.preload=click.preload='none';
const stats={firstFrame:null,readyMs:null,errors:[],inputLatency:[],gates:[],decodedImages:[],unsupported:[],completed:false};
let screen='opening',gateIndex=0,waiting=false,resuming=false,disposed=false,unlocked=false,frameId=0,padId=0,lastPad=new Set(),inputAt=null,touchStart=null,epoch=0;
const cache=new Map();let decodeQueue=Promise.resolve();
const bounded=(array,item)=>{array.push(item);if(array.length>32)array.shift();};
function unsupported(name){bounded(stats.unsupported,name);}
function unlockAudio(){unlocked=true;video.muted=false;}
function image(path){
 if(cache.has(path))return cache.get(path);
 const job=decodeQueue.then(async()=>{if(disposed)return null;const img=new Image();img.decoding='async';img.src=new URL(path,base);await img.decode();bounded(stats.decodedImages,path);return img;});
 decodeQueue=job.catch(()=>{});cache.set(path,job);while(cache.size>2)cache.delete(cache.keys().next().value);return job;
}
function warm(index){const g=graph.gates[index];if(g)image(g.file).catch(e=>{if(!disposed)bounded(stats.errors,String(e));});}
function button(label,box,run){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);const[x,y,w,h]=box;Object.assign(b.style,{left:x/graph.width*100+'%',top:y/graph.height*100+'%',width:w/graph.width*100+'%',height:h/graph.height*100+'%'});b.addEventListener('click',e=>{e.stopPropagation();unlockAudio();run();});controls.append(b);}
function bind(){
 controls.replaceChildren();
 const g=graph.gates[gateIndex];
 if(waiting&&g?.visiblePrompt)button(g.label,g.action==='camera'?graph.cameraBox:graph.brakeBox,()=>action(g.action));
 if(video.currentTime>=71)button('ANNA',graph.annaBox,()=>unsupported('ANNA destination is not recorded'));
}
async function holdGate(g){
 waiting=true;resuming=false;video.pause();screen=g.name;const mine=++epoch;
 bounded(stats.gates,{name:g.name,sourceTime:video.currentTime,frame:g.frame,at:performance.now()});bind();
 try{const img=await image(g.file);if(disposed||mine!==epoch||!waiting||!img)return;held.src=img.src;held.hidden=false;warm(gateIndex+1);}catch(e){if(!disposed)bounded(stats.errors,String(e));}
}
function onFrame(now,m){
 if(disposed)return;
 if(stats.firstFrame===null)stats.firstFrame=performance.now();
 if(resuming){resuming=false;held.hidden=true;screen='playing';if(inputAt!==null){bounded(stats.inputLatency,{action:graph.gates[gateIndex-1]?.action,ms:performance.now()-inputAt,sourceTime:m.mediaTime});inputAt=null;}}
 if(!waiting){
  const g=graph.gates[gateIndex];
  if(g&&m.mediaTime>=g.time-0.0001){holdGate(g);}
  else if(g&&g.time-m.mediaTime<4)warm(gateIndex);
 }
 frameId=video.requestVideoFrameCallback(onFrame);
}
async function resume(){
 const g=graph.gates[gateIndex];if(!g||!waiting||resuming)return;
 ++epoch;waiting=false;resuming=true;inputAt=performance.now();gateIndex++;screen='transition';controls.replaceChildren();
 // Keep the exact held picture visible until the next native frame is presented.
 try{await video.play();}catch(e){if(e.name==='NotAllowedError'){video.muted=true;await video.play();}else if(e.name!=='AbortError'&&!disposed)bounded(stats.errors,String(e));}
}
function action(name){
 if(disposed)return;
 if(name==='fullscreen'){(document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()).catch(()=>{});return;}
 const g=graph.gates[gateIndex];
 if(waiting&&g?.action===name){unlockAudio();resume();return;}
 if(['camera','brake','anna','menu'].includes(name)&&waiting)unsupported(name+' outcome is not recorded at this state');
}
document.addEventListener('pointerdown',()=>{unlockAudio();},{capture:true});
document.addEventListener('keydown',e=>{
 if(['Home','F1','`'].includes(e.key))return;
 const name=({v:'camera',V:'camera',c:'camera',C:'camera',s:'brake',S:'brake',f:'fullscreen',F:'fullscreen',Escape:'menu'})[e.key];
 if(!name)return;if(e.key==='Escape'&&document.fullscreenElement)return;e.preventDefault();if(!e.repeat){unlockAudio();action(name);}
});
stage.addEventListener('wheel',e=>{if(waiting&&graph.gates[gateIndex]?.action==='camera'){e.preventDefault();action('camera');}},{passive:false});
stage.addEventListener('touchstart',e=>{if(e.touches.length===1)touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
stage.addEventListener('touchend',e=>{if(!touchStart||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;touchStart=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5)action('camera');},{passive:true});
stage.addEventListener('dblclick',()=>action('fullscreen'));
function pads(){
 if(disposed)return;const now=new Set();
 for(const p of navigator.getGamepads?.()||[]){if(!p)continue;for(const [i,name]of [[5,'camera'],[6,'brake']])if(p.buttons[i]?.pressed){now.add(name);if(!lastPad.has(name)){unlockAudio();action(name);}}}
 lastPad=now;padId=requestAnimationFrame(pads);
}
function dispose(){if(disposed)return;disposed=true;++epoch;video.cancelVideoFrameCallback(frameId);cancelAnimationFrame(padId);video.pause();video.removeAttribute('src');video.load();cache.clear();controls.replaceChildren();}
window.addEventListener('pagehide',dispose,{once:true});
video.addEventListener('error',()=>{if(!disposed)bounded(stats.errors,'Native media error '+video.error?.code);});
video.addEventListener('ended',()=>{screen='complete';stats.completed=true;controls.replaceChildren();});
stats.readyMs=performance.now();
window.simulation={ready:true,video,music,click,stage,unlockAudio,input:{action,destroy:dispose},performance:stats,reference:graph,get screen(){return screen;},get state(){return{gateIndex,waiting,resuming};},get currentVideo(){return video;}};
video.muted=true;video.src=new URL(graph.video,base);frameId=video.requestVideoFrameCallback(onFrame);pads();
video.play().catch(e=>{if(e.name!=='AbortError'&&!disposed)bounded(stats.errors,String(e));});
