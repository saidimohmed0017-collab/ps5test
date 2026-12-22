// Visible pixels and audio are exclusively original source media. No drawn game UI.
const base=new URL('../',import.meta.url),stage=document.querySelector('#stage'),video=document.querySelector('#footage'),plane=document.querySelector('#plane'),still=document.querySelector('#held-frame'),controls=document.querySelector('#controls');
const graph=await fetch(new URL('assets/graph.json',base)).then(r=>r.json());
// Only this game's fully opaque iframe can cover the dashboard. Skip painting
// that covered surface; CSS automatically restores it on Home, close or removal.
// The shared dashboard source, input polling, overlays and other games are untouched.
if(window.parent!==window&&window.frameElement?.id==='browser-game'){
 const d=window.parent.document;
 if(!d.getElementById('ragnarok-covered-surface')){
  const s=d.createElement('style');s.id='ragnarok-covered-surface';
  s.textContent='body:has(>iframe#browser-game[src*="/simulations/god-of-war-ragnarok/"]:not([hidden]))>#app{content-visibility:hidden}';
  d.head.append(s);
 }
}
const state={screen:'opening',setup:0,imageRow:0,hfr:true,main:1,category:0,difficulty:2,audioPanel:false};
const stats={ready:null,firstFrame:null,movies:[],latency:[],errors:[],unsupported:[],waits:[],frameGaps:[],decodedFrames:0};
const music=new Audio(),click=new Audio();music.preload='none';click.preload='none';
let epoch=0,unlocked=false,disposed=false,mode='transition',padPoll,oldPad=new Set(),lastPad=0,idleTimer,ambient='',inFlight=null;
let mediaOwner=0,preparation=null;
const images=new Map(),prefetches=new Map();let decodeQueue=Promise.resolve();
function frame(name){const path=graph.states[name].file;if(images.has(path)){const p=images.get(path);images.delete(path);images.set(path,p);return p;}const p=decodeQueue.then(async()=>{const im=new Image();im.decoding='async';im.src=new URL(path,base);await im.decode();return im;});decodeQueue=p.catch(()=>{});images.set(path,p);while(images.size>4)images.delete(images.keys().next().value);return p;}
function prefetch(name){if(window.GameSimuMedia?.isIOS)return;const clip=graph.clips[name];if(!clip||clip.bytes>1200000||prefetches.has(name))return;while(prefetches.size>=2){const [k,p]=prefetches.entries().next().value;prefetches.delete(k);p.then(u=>u&&URL.revokeObjectURL(u));}prefetches.set(name,fetch(new URL(clip.file,base),{priority:'low',cache:'force-cache'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.blob();}).then(b=>URL.createObjectURL(b)).catch(()=>null));}
function unlockAudio(){unlocked=true;video.muted=false;if(ambient&&music.paused)music.play().catch(()=>{});}
function sound(name){click.pause();click.src=new URL('audio/'+name+'.wav',base);click.currentTime=0;if(unlocked)click.play().catch(()=>{});}
function background(name){if(ambient===name)return;music.pause();ambient=name;if(name){music.src=new URL('audio/'+name+'.wav',base);music.loop=true;if(unlocked)music.play().catch(()=>{});}}
function unsupported(name){stats.unsupported.push({name,time:performance.now()});}
function area(label,box,run,hover){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);const[x,y,w,h]=box;Object.assign(b.style,{left:x/1920*100+'%',top:y/1080*100+'%',width:w/1920*100+'%',height:h/1080*100+'%'});b.addEventListener('click',e=>{e.stopPropagation();unlockAudio();run();});if(hover)b.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&e.buttons===0)hover();});controls.append(b);return b;}
const categories=['Gameplay','Graphics & Camera','Audio & Subtitles','Text & Color','Language','Controller Remapping','View Controls','Accessibility','Audio Cue Glossary'];
const categoryFrames=['settings-gameplay','settings-graphics','settings-audio','settings-text','settings-language','settings-remapping','settings-controls','settings-accessibility'];
const mainLabels=['God of War Recap','New Game','Settings','Accessibility Presets'];
const difficultyLabels=['Give Me Story','Give Me Grace','Give Me Balance','Give Me No Mercy','Give Me God of War'];
function stateFrame(){switch(state.screen){case'setup':return state.setup?'guided':'quick';case'image':return state.imageRow===0?'image-brightness-'+(state.hfr?'on':'off'):state.imageRow===1?'image-graphics-'+(state.hfr?'on':'off'):state.imageRow===2?'image-hfr-'+(state.hfr?'on':'off'):'image-next-'+(state.hfr?'on':'off');case'reset':return'reset';case'audio':return'audio-finish';case'menu':return['menu-recap','menu-new','menu-settings'][state.main]||'menu-settings';case'settings':return categoryFrames[state.category];case'audio-panel':return'audio-panel';case'difficulty':return{2:'difficulty-balanced',3:'difficulty-mercy',4:'difficulty-god'}[state.difficulty];case'warning':return'difficulty-confirm';case'complete':return'complete';default:return'launch';}}
function bind(){const key=mode==='transition'?'transition':state.screen;if(controls.dataset.screen===key)return;controls.dataset.screen=key;controls.replaceChildren();if(mode==='transition')return;
 if(state.screen==='setup'){
  area('Quick Start',[210,280,710,405],()=>choose('setup',0),()=>choose('setup',0));area('Guided Setup',[995,280,710,405],()=>choose('setup',1),()=>choose('setup',1));
  area('Continue',[1635,990,240,80],confirm);area('Screen Reader Off',[1300,990,330,80],()=>unsupported('Screen Reader On is not recorded'));
 }else if(state.screen==='image'){
  ['SDR Brightness','Graphics Mode','High Frame Rate Mode','Next Step: Audio Calibration'].forEach((label,i)=>area(label,i<3?[35,600+i*62,1070,62]:[330,828,680,105],()=>{if(i===3)return confirmImage();if(i===2&&state.imageRow===2)return change(1);choose('imageRow',i);},()=>choose('imageRow',i)));
  area('High Frame Rate Mode previous',[590,733,65,56],()=>{state.imageRow=2;change(-1);});area('High Frame Rate Mode next',[1030,733,80,56],()=>{state.imageRow=2;change(1);});
  area('Default All',[1470,1000,270,75],()=>movie('reset-open','reset'));area('Back',[1740,1000,150,75],back);
 }else if(state.screen==='reset'){
  area('Confirm defaults',[780,590,220,65],confirm);area('Cancel defaults',[1000,590,220,65],back);
 }else if(state.screen==='audio'){
  area('Volume Balance',[35,180,1010,60],()=>unsupported('Volume Balance alternatives absent'));area('Output Device',[35,245,1010,60],()=>unsupported('Output Device alternatives absent'));area('Finish Setup',[35,355,1010,75],confirm);area('Back',[1740,1000,150,75],back);
 }else if(state.screen==='menu'){
  mainLabels.forEach((label,i)=>area(label,[100,366+i*60,720,60],()=>selectMain(i,true),()=>selectMain(i,false)));
 }else if(state.screen==='settings'){
  categories.forEach((label,i)=>area(label,[30,130+i*82.5,625,82],()=>{if(i===8)return unsupported('Audio Cue Glossary destination not recorded');if(i===state.category)return confirm();choose('category',i);},()=>{if(i<8)choose('category',i);}));
  area('Open Audio & Subtitles',[680,125,1090,80],confirm);
  area('Back',[1740,1000,150,75],back);
 }else if(state.screen==='audio-panel'){
  area('Audio Calibration',[20,115,1080,80],confirm);area('Back',[1740,1000,150,75],back);
 }else if(state.screen==='difficulty'){
  difficultyLabels.forEach((label,i)=>area(label,[100,366+i*60,720,60],()=>selectDifficulty(i,true),()=>selectDifficulty(i,false)));
 }else if(state.screen==='warning'){
  area('Yes',[810,630,160,68],confirm);area('No',[990,630,160,68],back);
 }
}
function idleName(){if(state.screen==='menu')return['idle-recap','idle-new','idle-settings'][state.main];if(state.screen==='difficulty'&&state.difficulty===4)return'idle-difficulty';return null;}
async function show(screen=state.screen,{idle=true,heldFrame=null}={}){
 const mine=++epoch,start=performance.now();clearTimeout(idleTimer);state.screen=screen;mode='state';inFlight=null;
 const key=heldFrame||stateFrame();try{const im=await frame(key);if(mine!==epoch||disposed)return;video.pause();still.src=im.src;still.hidden=false;bind();stats.latency.push({screen,key,ms:performance.now()-start});background(['setup','image','audio','reset'].includes(screen)?'setup-ambient':['menu','settings','audio-panel','difficulty','warning'].includes(screen)?'menu-ambient':'');
 if(screen==='setup'){frame(state.setup?'quick':'guided').catch(()=>{});prefetch(state.setup?'guided-image':'quick-image');}
 if(screen==='image'){frame('image-hfr-'+(state.hfr?'off':'on')).catch(()=>{});prefetch('image-audio');}
 if(screen==='menu'){frame(['menu-new','menu-settings','menu-recap'][(state.main+1)%3]).catch(()=>{});prefetch('menu-settings');prefetch('new-game');}
 if(screen==='settings'){frame(categoryFrames[(state.category+1)%8]).catch(()=>{});}
 if(screen==='difficulty'){frame(state.difficulty===4?'difficulty-mercy':'difficulty-god').catch(()=>{});prefetch('difficulty-warning');}
 const clip=idle&&idleName();if(clip)idleTimer=setTimeout(()=>{if(mine===epoch)movie(clip,screen,{idle:true});},180);
 else if(screen==='setup')warm(state.setup?'guided-image':'quick-image');
 else if(screen==='image')warm('image-audio');
 else if(screen==='audio'&&!state.audioPanel)warm('logos-menu');
 else if(screen==='settings')warm('settings-back');
 }catch(e){stats.errors.push(String(e));}
}
function waitFor(event,mine){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{clean();reject(new Error(event+' timed out'));},15000);const done=()=>{clean();resolve(mine===epoch);};const error=()=>{clean();reject(new Error(video.error?.message||'Media load error'));};function clean(){clearTimeout(timer);video.removeEventListener(event,done);video.removeEventListener('error',error);}video.addEventListener(event,done,{once:true});video.addEventListener('error',error,{once:true});});}
// Static source states leave the single decoder free. Prepare the next likely
// transition behind that opaque frame, without playing it or opening another decoder.
function warm(name){
 if(preparation?.name===name)return;
 const owner=++mediaOwner,clip=graph.clips[name],mine=epoch;
 const promise=(async()=>{
  const url=await prefetches.get(name);if(owner!==mediaOwner||disposed)return false;
  video.pause();video.onended=null;const loaded=waitFor('loadedmetadata',mine);
  video.preload='metadata';video.src=url||new URL(clip.file,base);video.load();await loaded;
  if(owner!==mediaOwner||disposed)return false;
  const sought=waitFor('seeked',mine);video.currentTime=clip.lead;await sought;
  return owner===mediaOwner&&!disposed;
 })().catch(()=>false);
 preparation={name,owner,promise};
}
let lastFrameClock=null;
async function movie(name,next,{idle=false}={}){
 const mine=++epoch,clip=graph.clips[name],start=performance.now();clearTimeout(idleTimer);mode=idle?'state':'transition';inFlight=name;if(!idle){controls.replaceChildren();controls.dataset.screen='transition';state.screen=name==='recap'?'recap':name==='begin-story'?'cinematic':name==='opening'?'opening':'transition';}
 background('');video.pause();click.pause();video.onended=null;lastFrameClock=null;
 const destination=idle?name+'-end':null;const nextKey=idle?destination:({setup:'quick',image:state.hfr?'image-brightness-on':'image-hfr-off',audio:'audio-finish',reset:'reset',menu:['menu-recap','menu-new','menu-settings'][state.main],settings:categoryFrames[state.category],difficulty:'difficulty-balanced',warning:'difficulty-confirm',complete:'complete'}[next]);
 if(nextKey)frame(nextKey).catch(()=>{});
 try{
  const prepared=preparation?.name===name?preparation:null;
  const ready=prepared&&await prepared.promise&&prepared.owner===mediaOwner;
  if(mine!==epoch)return;
  if(!ready){
   mediaOwner++;preparation=null;
   const url=await prefetches.get(name);if(mine!==epoch)return;
   const loaded=waitFor('loadedmetadata',mine);video.src=url||new URL(clip.file,base);video.preload='auto';video.load();if(!await loaded)return;
   const sought=waitFor('seeked',mine);video.currentTime=clip.lead;if(!await sought)return;
  }
  preparation=null;video.preload='auto';
  if(mine!==epoch||disposed)return;video.muted=!unlocked;
  let finished=false;
  const finish=()=>{if(finished||mine!==epoch)return;finished=true;video.pause();if(idle){show(next,{idle:false,heldFrame:destination});}else{state.screen=next;show(next);}};
  const presented=(now,metadata)=>{
   if(mine!==epoch||disposed)return;
   // Firefox can report rVFC mediaTime beyond this remuxed file's duration.
   // The HTML media clock remains accurate after seeking in both browsers.
   const mediaTime=video.currentTime;
   if(mediaTime<clip.lead-1/120){video.requestVideoFrameCallback(presented);return;}
   if(!still.hidden){still.hidden=true;if(stats.firstFrame===null)stats.firstFrame=performance.now();stats.movies.push({name,readyMs:performance.now()-start,lead:clip.lead});if(idle)bind();}
   stats.decodedFrames++;
   if(lastFrameClock!==null&&mediaTime<clip.stop-.05){const gap=now-lastFrameClock;if(gap>35)stats.frameGaps.push({name,ms:gap});}lastFrameClock=now;
   if(mediaTime>=clip.stop-1/120){finish();return;}video.requestVideoFrameCallback(presented);
  };
  video.requestVideoFrameCallback(presented);video.onended=finish;
  await video.play().catch(()=>{video.muted=true;return video.play();});
 }catch(e){if(mine===epoch)stats.errors.push(String(e));}
}
function choose(key,value){if(mode==='transition'||state[key]===value)return;state[key]=value;sound('navigate');show();}
function selectMain(i,activate){if(i===3){if(activate)unsupported('Accessibility Presets not opened');return;}if(state.main!==i){state.main=i;sound('navigate');show();}if(activate)confirm();}
function selectDifficulty(i,activate){if(i<2){if(activate)unsupported(difficultyLabels[i]+' preview not recorded');return;}if(state.difficulty!==i){state.difficulty=i;sound('navigate');show();}if(activate)confirm();}
function confirmImage(){state.imageRow=3;movie('image-audio','audio');}
function confirm(){if(mode==='transition')return;
 switch(state.screen){
 case'setup':state.imageRow=0;return movie(state.setup?'guided-image':'quick-image','image');
 case'image':if(state.imageRow===3)return confirmImage();if(state.imageRow===2)return change(1);return unsupported('No alternate '+(state.imageRow?'Graphics Mode':'SDR Brightness')+' value recorded');
 case'reset':state.hfr=false;state.imageRow=2;sound('confirm');return show('image');
 case'audio':if(state.audioPanel){state.audioPanel=false;sound('back');return show('audio-panel');}state.main=1;return movie('logos-menu','menu');
 case'menu':if(state.main===0){state.main=0;return movie('recap','menu');}if(state.main===1){state.difficulty=2;return movie('new-game','difficulty');}state.category=0;return movie('menu-settings','settings');
 case'settings':if(state.category===2){sound('confirm');return show('audio-panel');}return unsupported(categories[state.category]+' inner panel not opened');
 case'audio-panel':state.audioPanel=true;sound('confirm');return show('audio');
 case'difficulty':if(state.difficulty===4)return movie('difficulty-warning','warning');return unsupported('Only Give Me God of War continuation is recorded');
 case'warning':return movie('begin-story','complete');
 }
}
function back(){if(mode==='transition')return;
 switch(state.screen){
 case'image':return movie('image-back','setup');
 case'reset':sound('back');return show('image');
 case'audio':sound('back');return show(state.audioPanel?'audio-panel':'image');
 case'menu':return;
 case'settings':state.main=2;return movie('settings-back','menu');
 case'audio-panel':sound('back');state.category=2;return show('settings');
 case'difficulty':sound('back');state.main=1;return show('menu');
 case'warning':sound('back');return show('difficulty');
 }
}
function change(dir){if(mode==='transition')return;
 if(state.screen==='setup')return choose('setup',state.setup?0:1);
 if(state.screen==='image'&&state.imageRow===2){state.hfr=!state.hfr;sound('change');return show();}
 if(state.screen==='image')unsupported('Alternate calibration value absent');
}
function action(name){if(name==='fullscreen'){const root=stage;const f=document.fullscreenElement?document.exitFullscreen():root.requestFullscreen?.();f?.catch(()=>{});return;}if(mode==='transition')return;
 if(name==='confirm')return confirm();if(name==='back')return back();if(name==='left'||name==='right')return change(name==='left'?-1:1);
 if(name==='default'){if(state.screen==='image')movie('reset-open','reset');else unsupported('Defaults dialog for this panel not recorded');return;}
 if(name==='up'||name==='down'){const dir=name==='up'?-1:1;
  if(state.screen==='image')choose('imageRow',Math.max(0,Math.min(3,state.imageRow+dir)));
  else if(state.screen==='menu')selectMain(Math.max(0,Math.min(2,state.main+dir)),false);
  else if(state.screen==='settings')choose('category',Math.max(0,Math.min(7,state.category+dir)));
  else if(state.screen==='difficulty')selectDifficulty(Math.max(2,Math.min(4,state.difficulty+dir)),false);
 }
}
video.addEventListener('waiting',()=>stats.waits.push({name:inFlight,time:performance.now(),mediaTime:video.currentTime,readyState:video.readyState}));
document.addEventListener('pointerdown',unlockAudio,{capture:true});
document.addEventListener('keydown',e=>{if(['Home','F1','`'].includes(e.key))return;const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'confirm',' ':'confirm',Escape:'back',Backspace:'back',f:'fullscreen',F:'fullscreen',t:'default',T:'default'};if(keys[e.key]){e.preventDefault();if(e.repeat)return;unlockAudio();action(keys[e.key]);}});
stage.addEventListener('dblclick',e=>{if(e.target===video||e.target===stage)action('fullscreen');});
let touchStart=null;stage.addEventListener('touchstart',e=>{if(e.touches.length===1)touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});stage.addEventListener('touchend',e=>{if(!touchStart||!e.changedTouches[0])return;const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;touchStart=null;if(Math.max(Math.abs(dx),Math.abs(dy))>45)action(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');},{passive:true});
function pollPads(){if(disposed)return;const now=new Set();for(const pad of navigator.getGamepads?.()||[]){if(!pad)continue;const buttons={0:'confirm',1:'back',3:'default',12:'up',13:'down',14:'left',15:'right'};for(const[i,n]of Object.entries(buttons))if(pad.buttons[i]?.pressed)now.add(n);if(pad.axes?.[0]<-.55)now.add('left');if(pad.axes?.[0]>.55)now.add('right');if(pad.axes?.[1]<-.55)now.add('up');if(pad.axes?.[1]>.55)now.add('down');}for(const n of now)if(!oldPad.has(n)||performance.now()-lastPad>240){unlockAudio();action(n);lastPad=performance.now();}oldPad=now;padPoll=requestAnimationFrame(pollPads);}
pollPads();
function destroy(){if(disposed)return;disposed=true;epoch++;clearTimeout(idleTimer);cancelAnimationFrame(padPoll);for(const m of [video,music,click]){m.pause();m.removeAttribute('src');m.load();}for(const p of prefetches.values())p.then(u=>u&&URL.revokeObjectURL(u));prefetches.clear();images.clear();}
window.addEventListener('pagehide',destroy,{once:true});
const openingFrame=await frame('launch');still.src=openingFrame.src;still.hidden=false;
stats.ready=performance.now();
window.simulation={ready:true,input:{action,destroy},stage,video,music,click,unlockAudio,performance:stats,reference:graph,get state(){return structuredClone(state);},get screen(){return state.screen;},get mode(){return mode;},get resources(){return{decodedImages:images.size,videoDecoders:1,prefetchedClips:prefetches.size};}};
await movie('opening','setup');
