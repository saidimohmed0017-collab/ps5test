// Only original video pixels, lossless source frames and recorded sound are rendered.
const video=document.querySelector('video'),held=document.querySelector('#held'),controls=document.querySelector('#controls'),stage=document.querySelector('#stage');
const graph=await fetch('assets/graph.json').then(r=>r.json());
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const av1=video.canPlayType('video/mp4; codecs="av01.0.13M.08"');
const useCompatibility=ios||!av1;
const launchCompatibility=useCompatibility;
const media={launch:launchCompatibility?'media/launch-ios.mp4':'media/original-launch.mp4',lobby:useCompatibility?'media/lobby-ios.mp4':'media/original-lobby.mp4'};
const state={screen:'opening',preset:1,mode:'transition',disposed:false};
const stats={firstFrame:null,transitions:[],waits:[],errors:[],unsupported:[],frames:0,maxGap:0,codec:(launchCompatibility?'H264/AAC launch':'original AV1 launch')+' + '+(useCompatibility?'HEVC10/AAC HDR':'original AV1 HDR'),inputs:[]};
const music=new Audio(),click=new Audio();music.loop=true;music.preload='none';click.preload='none';
let unlocked=false,epoch=0,segment=null,source='',frameRequest=0,padRequest=0,lastFrame=0,lastPad=0,lastButtons=new Set(),ambient='',controller=null,resumePoint=null;
const images=new Map();
async function frame(name){if(images.has(name)){const p=images.get(name);images.delete(name);images.set(name,p);return p;}const p=(async()=>{const im=new Image();im.src='frames/'+name+'.png';await im.decode();return im;})();images.set(name,p);while(images.size>3)images.delete(images.keys().next().value);return p;}
function unlockAudio(){if(ios&&!navigator.userActivation?.isActive)return;unlocked=true;if(!video.paused)video.muted=false;if(ambient&&music.paused)music.play().catch(()=>{});}
function background(name){if(ambient===name)return;music.pause();ambient=name;if(name){music.src='audio/'+name+'.wav';if(unlocked)music.play().catch(()=>{});}}
function sound(){if(!unlocked)return;click.pause();click.src='audio/select.wav';click.play().catch(()=>{});}
function unsupported(name){stats.unsupported.push({name,at:performance.now()});}
function area(label,box,run){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);const[x,y,w,h]=box;Object.assign(b.style,{left:x/1920*100+'%',top:y/1080*100+'%',width:w/1920*100+'%',height:h/1080*100+'%'});b.onclick=()=>{unlockAudio();stats.inputs.push(label);run();};controls.append(b);return b;}
function bind(){controls.replaceChildren();controls.dataset.screen=state.mode==='transition'?'transition':state.screen;if(state.mode==='transition')return;
 if(state.screen==='title')area('Press X To Start',[785,865,360,85],confirm);
 if(state.screen==='letter')area('Start Game',[1700,1015,205,65],confirm);
 if(state.screen==='presets'){
  const scroll=state.preset>=15?486:state.preset>=10?188:0;
  for(let i=0;i<16;i++){const y=236+Math.floor(i/5)*298-scroll,top=Math.max(225,y),bottom=Math.min(993,y+275);if(bottom>top)area('Preset '+(i+1),[93+(i%5)*159,top,140,bottom-top],()=>choose(i));}
  area('Select',[1630,1015,155,65],confirm);area('Back',[1785,1015,130,65],back);
  ['Presets','Facewear','Hairstyles','Complexion','Eyebrows','Finalize'].forEach((name,i)=>area(name,[217+i*90,108,82,80],()=>i===0?null:i===1?customize():unsupported(name+' destination is not stably recorded')));
  area('Next customization tab',[774,113,65,65],customize);
  const avatar=area('Rotate character',[1000,150,900,850],()=>{});let down=null;avatar.addEventListener('pointerdown',e=>{unlockAudio();down=e.clientX;avatar.setPointerCapture(e.pointerId);});avatar.addEventListener('pointerup',e=>{if(down!==null&&Math.abs(e.clientX-down)>35)rotate();down=null;});
 }else if(state.screen==='eyebrows'){
  area('Presets',[215,105,86,83],back);area('Back',[1775,1015,140,65],back);
  ['Facewear','Hairstyles','Complexion','Eyebrows','Finalize'].forEach((name,i)=>area(name,[307+i*90,108,82,80],()=>unsupported(name+' alternatives are absent from the recording')));
  area('Eye colour',[100,240,780,85],()=>unsupported('Eye colour alternatives not recorded'));
  area('Eyebrow colour',[100,330,780,85],()=>unsupported('Eyebrow colour alternatives not recorded'));
  area('Eyebrow shape',[100,445,780,560],()=>unsupported('Eyebrow shape alternatives not recorded'));
 }
}
function waitFor(name,signal){return new Promise((resolve,reject)=>{let timer;const done=()=>{clean();resolve();},error=()=>{clean();reject(new Error(video.error?.message||name+' failed'));},abort=()=>{clean();reject(new DOMException('Superseded','AbortError'));};function clean(){clearTimeout(timer);video.removeEventListener(name,done);video.removeEventListener('error',error);signal?.removeEventListener('abort',abort);}video.addEventListener(name,done,{once:true});video.addEventListener('error',error,{once:true});signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(error,20000);});}
async function show(screen,preset=state.preset){const mine=++epoch;controller?.abort();video.pause();segment=null;state.mode='state';state.screen=screen;state.preset=preset;const name=screen==='presets'?'preset-'+preset:screen;try{const im=await frame(name);if(mine!==epoch||state.disposed)return;held.src=im.src;held.hidden=false;bind();background(screen==='presets'?'characters':screen);if(screen==='presets'){frame('preset-'+((preset+1)%16)).catch(()=>{});if(preset===3)warm('lobby',7.75);}}catch(e){stats.errors.push(String(e));}}
// A source still frees the only decoder for the next recorded transition.
async function warm(kind,time){controller?.abort();controller=new AbortController();const signal=controller.signal,mine=epoch;try{if(source!==kind||video.readyState<1){source=kind;video.src=media[kind];video.load();await waitFor('loadedmetadata',signal);}if(mine!==epoch||state.disposed)return;if(Math.abs(video.currentTime-time)>.002){const ready=waitFor('seeked',signal);video.currentTime=time;await ready;}}catch(e){if(e.name!=='AbortError')stats.errors.push(String(e));}}
// One video decoder; the last source frame stays painted while the next range
// seeks and decodes. Native HTTP media URLs also work on iPhone (no Blob MP4s).
async function movie(kind,start,end,next,{hold=null,interactive=null}={}){
 const mine=++epoch,t0=performance.now(),previous=state.screen;controller?.abort();controller=new AbortController();const signal=controller.signal;state.mode='transition';bind();background('');video.pause();segment=null;
 try{
  if(hold){const im=await frame(hold);if(mine!==epoch)return;held.src=im.src;held.hidden=false;}
  if(source!==kind||video.readyState<1){source=kind;video.src=media[kind];video.load();await waitFor('loadedmetadata',signal);}
  // Continue adjacent recorded ranges without seeking back over an already
  // decoded frame (which would repeat several seconds of AV1 GOP decoding).
  if(Math.abs(video.currentTime-start)>.05){const seek=waitFor('seeked',signal);video.currentTime=start;await seek;}
  if(mine!==epoch||state.disposed)return;
  video.muted=!unlocked;segment={mine,end,next,t0,shown:false,interactive};
  try{await video.play();}catch(e){if(e.name!=='NotAllowedError')throw e;video.muted=true;await video.play();}
 }catch(e){if(e.name!=='AbortError'){stats.errors.push(String(e));if(mine===epoch&&!state.disposed){video.pause();state.screen=previous;state.mode='state';bind();if(previous==='presets')background('characters');}}}
}
function onFrame(now,meta){if(state.disposed)return;stats.frames++;if(lastFrame&&segment?.shown)stats.maxGap=Math.max(stats.maxGap,now-lastFrame);lastFrame=now;
 if(stats.firstFrame===null)stats.firstFrame=performance.now();
 if(segment&&segment.mine===epoch){if(!segment.shown){segment.shown=true;held.hidden=true;stats.transitions.push({source,ms:performance.now()-segment.t0,start:video.currentTime});if(segment.interactive){state.mode='state';state.screen=segment.interactive;bind();}}
  if(meta.mediaTime>=segment.end){const next=segment.next;video.pause();segment=null;if(typeof next==='function')next();else{state.mode='state';state.screen=next;bind();}}
 }
 if(video.requestVideoFrameCallback)frameRequest=video.requestVideoFrameCallback(onFrame);
}
if(video.requestVideoFrameCallback)frameRequest=video.requestVideoFrameCallback(onFrame);
else video.addEventListener('timeupdate',()=>onFrame(performance.now(),{mediaTime:video.currentTime}));
video.addEventListener('waiting',()=>stats.waits.push({at:performance.now(),time:video.currentTime}));
video.addEventListener('error',()=>stats.errors.push(video.error?.message||'video error'));
function idle(screen,loop=false){const[start,end]=screen==='title'?[loop?23.707017:20,28]:[loop?85.368617:80.2,91.1];movie('launch',start,end,()=>idle(screen,true),{interactive:screen});}
function confirm(){if(state.mode==='transition')return;if(state.screen==='title')movie('launch',76.1,80.2,()=>idle('letter'));else if(state.screen==='letter')movie('launch',91.25,94.4,()=>show('presets',state.preset));else if(state.screen==='presets')customize();}
function choose(i){if(state.mode==='transition'||i<0||i>15)return;if(state.preset!==i)sound();show('presets',i);}
function customize(){if(state.preset!==3)return unsupported('The customization sequence is recorded for preset 4 only');movie('lobby',7.75,9.85,'eyebrows',{hold:'preset-3'});}
function rotate(){if(state.screen!=='presets'||state.mode==='transition')return;if(state.preset!==4)return unsupported('Character rotation is recorded for preset 5 only');movie('launch',102.2,104.2,()=>{state.mode='state';state.screen='presets';bind();background('characters');},{hold:'preset-4'});}
function back(){if(state.mode==='transition')return;if(state.screen==='eyebrows')show('presets',state.preset);else if(state.screen==='presets')idle('letter',true);else if(state.screen==='letter')idle('title',true);}
function input(action){if(state.disposed)return;unlockAudio();stats.inputs.push(action);if(action==='fullscreen'){fullscreen();return;}if(state.mode==='transition')return;if(action==='rotate')rotate();else if(action==='confirm')confirm();else if(action==='back')back();else if(action==='next-tab')customize();else if(action==='previous-tab'&&state.screen==='eyebrows')back();else if(state.screen==='presets'){const delta={left:-1,right:1,up:-5,down:5}[action];if(delta)choose(Math.max(0,Math.min(15,state.preset+delta)));}}
function fullscreen(){const el=document.documentElement;if(document.fullscreenElement)document.exitFullscreen?.();else if(el.requestFullscreen)el.requestFullscreen().catch(()=>{});else video.webkitEnterFullscreen?.();}
const keyMap={Enter:'confirm',' ':'confirm',Escape:'back',Backspace:'back',ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyF:'fullscreen',KeyE:'next-tab',KeyQ:'previous-tab'};
const keys=e=>{const a=keyMap[e.code]||keyMap[e.key];if(a){e.preventDefault();if(!e.repeat)input(a);}};window.addEventListener('keydown',keys);
let swipe=null;stage.addEventListener('touchstart',e=>{unlockAudio();const t=e.changedTouches[0];swipe={x:t.clientX,y:t.clientY};},{passive:true});stage.addEventListener('touchend',e=>{if(!swipe)return;const t=e.changedTouches[0],dy=t.clientY-swipe.y,dx=t.clientX-swipe.x;swipe=null;if(Math.abs(dy)>50&&Math.abs(dy)>Math.abs(dx))input(dy>0?'up':'down');},{passive:true});
function pad(now){if(state.disposed)return;const g=navigator.getGamepads?.()?.find(Boolean);if(g&&now-lastPad>150){const actions=[];g.buttons.forEach((b,i)=>{if(b.pressed&&!lastButtons.has(i))actions.push(({0:'confirm',1:'back',4:'previous-tab',5:'next-tab',9:'fullscreen',12:'up',13:'down',14:'left',15:'right'})[i]);});if(Math.abs(g.axes[0]||0)>.65)actions.push(g.axes[0]>0?'right':'left');if(Math.abs(g.axes[1]||0)>.65)actions.push(g.axes[1]>0?'down':'up');lastButtons=new Set(g.buttons.flatMap((b,i)=>b.pressed?[i]:[]));if(actions.filter(Boolean).length){actions.filter(Boolean).forEach(input);lastPad=now;}}padRequest=requestAnimationFrame(pad);}padRequest=requestAnimationFrame(pad);
function dispose(){if(state.disposed)return;resumePoint={source,time:video.currentTime,segment:segment&&{...segment}};state.disposed=true;++epoch;controller?.abort();segment=null;ambient='';cancelAnimationFrame(padRequest);if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(frameRequest);window.removeEventListener('keydown',keys);for(const m of[video,music,click]){m.pause();m.removeAttribute('src');m.load();}images.clear();controls.replaceChildren();}
window.addEventListener('pagehide',dispose);
window.addEventListener('pageshow',e=>{if(!e.persisted||!state.disposed)return;state.disposed=false;lastButtons.clear();lastPad=0;window.addEventListener('keydown',keys);padRequest=requestAnimationFrame(pad);if(video.requestVideoFrameCallback)frameRequest=video.requestVideoFrameCallback(onFrame);const p=resumePoint;if(p?.segment)movie(p.source,p.time,p.segment.end,p.segment.next,{interactive:p.segment.interactive});else if(state.screen==='presets')show('presets',state.preset);else if(state.screen==='eyebrows')movie('lobby',9.85,9.9,'eyebrows',{hold:'preset-3'});else if(state.screen==='letter'||state.screen==='title')idle(state.screen,true);else movie('launch',0,20,()=>idle('title'));});
window.simulation={input,video,music,click,state,stats,graph,show,choose,unlockAudio,fullscreen,dispose,destroy:dispose};
movie('launch',0,20,()=>idle('title'));
