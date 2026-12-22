const mediaURL=(p,b)=>window.GameSimuMedia?.url(p,b)||new URL(p,b);
// Rendered game surfaces are exclusively unchanged reference frames and copied clips.
const base=new URL('/simulations/forza-horizon-5/',location.href),stage=document.querySelector('#stage'),plane=document.querySelector('#plane'),still=document.querySelector('#state-frame'),surface=document.querySelector('#surface'),controls=document.querySelector('#controls'),slots=[document.querySelector('#footage'),document.querySelector('#upcoming')];
const graph=await fetch(new URL('assets/graph.json',base)).then(r=>r.json());
const state={screen:'opening',row:0,mode:0,name:0,page:0,confirmedName:null,settingsReturn:'title'};
const stats={pending:false,firstFrame:null,appReady:null,movies:[],handoffs:[],errors:[],unsupportedActions:[],loadedFrames:[]};
const nextClip={'dashboard-launch':'title','title':'title-start','title-start':'setup-background','setup-background':'setup-names','setup-names':'names-background','names-background':'name-confirm','name-confirm':'loading','loading':'intro','intro':'air-hold','air-hold':'jump','jump':'drive-one','drive-one':'brake','brake':'drive-two','drive-two':'baja-cinematic','baja-cinematic':'drive-three'};
let active=0,mediaEpoch=0,renderEpoch=0,unlocked=false,destroyed=false,lastInput=0,padPoll,previous=new Set();const mediaName=['',''],mediaReady=[null,null],loadAbort=[null,null],cache=new Map();let decodeQueue=Promise.resolve(),frameTicket=0,currentClip=null,mediaStill=false,resumeAfterSettings=false;
const click=new Audio();click.preload='none';
const ambience=new Audio(new URL('audio/ambient.wav',base));ambience.preload='none';ambience.loop=true;
function mutedClip(name){return !unlocked||['setup-background','names-background'].includes(name);}
function suspended(){return document.hidden||!!(window.frameElement&&(window.frameElement.hidden||parent.document.querySelector('.qm.open')));}
function refreshAmbience(){if(unlocked&&!suspended()&&['setup','names','settings'].includes(state.screen))ambience.play().catch(()=>{});else ambience.pause();}
document.addEventListener('visibilitychange',refreshAmbience);
const hostObserver=new MutationObserver(refreshAmbience);if(window.frameElement){hostObserver.observe(window.frameElement,{attributes:true,attributeFilter:['hidden']});const overlays=parent.document.getElementById('overlays');if(overlays)hostObserver.observe(overlays,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});}

function sound(name){click.pause();click.src=new URL('audio/'+name+'.wav',base);if(unlocked)click.play().catch(()=>{});}
function unlockAudio(){unlocked=true;slots[active].muted=mutedClip(mediaName[active]);refreshAmbience();}
function unsupported(message){pushBounded(stats.unsupportedActions,message);}
async function image(path){if(cache.has(path)){const item=cache.get(path);cache.delete(path);cache.set(path,item);return item;}const job=decodeQueue.then(async()=>{const img=new Image();img.src=mediaURL(path,base);await img.decode();pushBounded(stats.loadedFrames,path);return img;});decodeQueue=job.catch(()=>{});cache.set(path,job);while(cache.size>(window.GameSimuMedia?.mobile?2:3))cache.delete(cache.keys().next().value);return job;}
function button(label,box,run,hover){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);const[x,y,w,h]=box;Object.assign(b.style,{left:x/3840*100+'%',top:y/2160*100+'%',width:w/3840*100+'%',height:h/2160*100+'%'});b.addEventListener('click',e=>{e.stopPropagation();unlockAudio();run();});if(hover)b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover();});controls.append(b);return b;}
function pushBounded(list,item){list.push(item);if(list.length>128)list.shift();}
function range(name){const c=graph.clips[name],timeline=c.file===graph.timeline.file;return{name,start:timeline?c.start:0,end:timeline?c.end:c.end-c.start,timeline,file:c.file};}
function release(index){
 const v=slots[index];v.hidden=true;loadAbort[index]?.abort();loadAbort[index]=null;v.pause();v.onended=null;
 mediaName[index]='';mediaReady[index]=null;if(v.hasAttribute('src')){v.removeAttribute('src');v.load();}
}
async function prepare(index,name){
 if(mediaName[index]===name)return mediaReady[index];
 const v=slots[index],r=range(name),url=mediaURL(r.file,base).href;
 if(v.currentSrc===url&&v.readyState>=2){mediaName[index]=name;mediaReady[index]=Promise.resolve(v);return v;}
 release(index);mediaName[index]=name;v.hidden=false;v.style.visibility='visible';v.style.zIndex='-1';v.preload='metadata';v.muted=true;
 const abort=new AbortController();loadAbort[index]=abort;
 mediaReady[index]=new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{reject(new Error('Media preload timeout: '+name));abort.abort();},30000);
  const done=()=>{clearTimeout(timeout);v.preload='metadata';resolve(v);abort.abort();loadAbort[index]=null;};
  const check=()=>{if(v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime-r.start)<.06)done();};
  v.addEventListener('loadedmetadata',()=>{if(r.start>.05)v.currentTime=r.start;check();},{signal:abort.signal});
  for(const type of ['loadeddata','seeked','canplay'])v.addEventListener(type,check,{signal:abort.signal});
  v.addEventListener('error',()=>{clearTimeout(timeout);reject(new Error('Media failed: '+name));abort.abort();},{signal:abort.signal});
  abort.signal.addEventListener('abort',()=>{clearTimeout(timeout);reject(new DOMException('Preload replaced','AbortError'));},{once:true});
 });
 v.src=url;v.load();return mediaReady[index];
}
function warm(name){
 if(!name||destroyed)return;const next=range(name),v=slots[active];
 // Adjacent long sections share the existing source clock. No spare decoder is needed.
 if(next.timeline&&v.currentSrc===mediaURL(next.file,base).href&&mediaName[active]!=='air-hold')return;
 prepare(1-active,name).catch(e=>{if(e.name!=='AbortError')pushBounded(stats.errors,String(e));});
}
async function playClip(name,screen,onEnd){
 const mine=++mediaEpoch,r=range(name),from=slots[active],sameTimeline=r.timeline&&from.currentSrc===mediaURL(r.file,base).href;
 const index=mediaName[1-active]===name?1-active:sameTimeline?active:!mediaName[active]||mediaName[active]===name?active:1-active,v=slots[index],started=performance.now();
 ++renderEpoch;requestedSurface=null;stats.pending=true;mediaStill=false;controls.replaceChildren();state.screen='transition';refreshAmbience();
 if(frameTicket)from.cancelVideoFrameCallback(frameTicket);
 currentClip={name,start:r.start,end:r.end};
 try{
  await prepare(index,name);if(mine!==mediaEpoch||destroyed)return;
  const seeking=Math.abs(v.currentTime-r.start)>.04||v.ended;
  if(index!==active)from.pause();if(seeking){v.pause();v.currentTime=r.start;}
  v.muted=mutedClip(name);v.hidden=false;v.style.visibility='visible';v.style.zIndex=index===active?'0':'-1';
  let first=true,finished=false;const lastPicture=Math.floor(r.end*graph.fps-.0001)/graph.fps;
  function reveal(){
   first=false;active=index;stats.pending=false;v.style.visibility='visible';slots[1-index].hidden=true;v.style.zIndex='0';still.hidden=true;surface.hidden=true;state.screen=screen;
   pushBounded(stats.movies,name);pushBounded(stats.handoffs,{name,ms:performance.now()-started});if(stats.firstFrame===null)stats.firstFrame=performance.now();
   if(screen==='setup'||screen==='names')renderSurface();else bind();refreshAmbience();
   if(r.timeline)release(1-index);warm(nextClip[name]);
  }
  function ended(){if(finished||mine!==mediaEpoch)return;finished=true;onEnd?.();if(mine===mediaEpoch)v.pause();}
  const frame=(now,m)=>{
   if(mine!==mediaEpoch||destroyed)return;
   if(mediaStill){frameTicket=v.requestVideoFrameCallback(frame);return;}
   if(first){
    if(m.mediaTime<r.start-.025||m.mediaTime>r.start+.25){frameTicket=v.requestVideoFrameCallback(frame);return;}
    reveal();
   }
   // Stop at the last source picture, not the padded MP4 edit-list/audio tail.
   if((!r.timeline||r.end<v.duration-.025)&&m.mediaTime>=lastPicture-.0001){ended();return;}
   frameTicket=v.requestVideoFrameCallback(frame);
  };
  v.onended=ended;frameTicket=v.requestVideoFrameCallback(frame);
  // iOS can delay the first frame callback beyond the .25s reveal window.
  // prepare() already decoded the exact initial source picture: expose that
  // picture before playback instead of leaving the previous clip on top.
  if(window.GameSimuMedia?.isIOS&&!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-r.start)<.04)reveal();
  await v.play().catch(e=>{if(e.name==='AbortError'||mine!==mediaEpoch)return;if(e.name!=='NotAllowedError')throw e;v.muted=true;return v.play();});
 }catch(e){if(e.name!=='AbortError'&&mine===mediaEpoch){stats.pending=false;pushBounded(stats.errors,String(e));}}
}
let requestedSurface=null,surfaceRunning=false;
async function renderSurface(){
 const mine=++renderEpoch;let path,box;
 if(state.screen==='setup'){path=graph.setupFrames[state.mode][state.row];box=graph.setupRect;}
 else if(state.screen==='names'){path=graph.names[state.name].file;box=graph.namesRect;}else return;
 requestedSurface={mine,path,box};if(surfaceRunning)return;surfaceRunning=true;
 try{
  while(requestedSurface){const request=requestedSurface;requestedSurface=null;const img=await image(request.path);
   if(request.mine!==renderEpoch||destroyed)continue;
   surface.src=img.src;const[x,y,w,h]=request.box;Object.assign(surface.style,{left:x/3840*100+'%',top:y/2160*100+'%',width:w/3840*100+'%',height:h/2160*100+'%'});surface.hidden=false;bind();
  }
 }catch(e){pushBounded(stats.errors,String(e));}finally{surfaceRunning=false;}
}
async function showFrame(path,screen){const mine=++renderEpoch;requestedSurface=null;mediaStill=true;slots.forEach(v=>v.pause());controls.replaceChildren();try{const img=await image(path);if(mine!==renderEpoch||destroyed)return;still.src=img.src;still.hidden=false;surface.hidden=true;state.screen=screen;bind();refreshAmbience();}catch(e){stats.errors.push(String(e));}}
function hold(screen){state.screen=screen;bind();refreshAmbience();}
function startTitle(){playClip('title','title',()=>hold('title'));}
function startSetup(){playClip('setup-background','setup',()=>hold('setup'));}
function startNames(){playClip('names-background','names',()=>hold('names'));}
function selectRow(row){if(state.row===row)return;state.row=row;sound('navigation');renderSurface();}
function chooseName(index){const n=graph.names[index];if(!n)return;if(index===state.name)return;state.name=index;state.page=n.page;sound('navigation');renderSurface();}
function scrollNames(dir){const pages=[...new Set(graph.names.map(n=>n.page))],page=pages[Math.max(0,Math.min(pages.length-1,pages.indexOf(state.page)+dir))],index=graph.names.findIndex(n=>n.page===page);chooseName(index);}
function moveName(dx,dy){const current=graph.names[state.name],cx=current.box[0]+current.box[2]/2,cy=current.box[1]+current.box[3]/2,candidates=graph.names.map((n,i)=>({n,i,x:n.box[0]+n.box[2]/2,y:n.box[1]+n.box[3]/2})).filter(p=>p.n.page===state.page&&(dx?Math.abs(p.y-cy)<30&&(p.x-cx)*dx>30:Math.abs(p.x-cx)<30&&(p.y-cy)*dy>30));candidates.sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));if(candidates.length)chooseName(candidates[0].i);else if(dy)scrollNames(dy);else unsupported('Adjacent nickname focus was not captured');}
function change(dir){if(state.screen==='setup'){state.mode=1-state.mode;sound('change');renderSurface();}else if(state.screen==='names')moveName(dir,0);else if(state.screen==='settings')unsupported('Only the displayed Video setting values are recorded');}
function openSettings(){resumeAfterSettings=!slots[active].paused;sound('confirm');state.settingsReturn=state.screen;showFrame(graph.settingsFrame,'settings');}
function confirm(){switch(state.screen){case'title':return playClip('title-start','transition',startSetup);case'setup':if(state.row===0)return playClip('setup-names','transition',startNames);if(state.row===1)return unsupported('Initial Accessibility destination is not recorded');if(state.row===2)return openSettings();return change(1);case'names':return playClip('name-confirm','transition',()=>showFrame(graph.posters[String(graph.confirm)],'confirm-name'));case'confirm-name':if(graph.names[state.name].name!=='You')return unsupported('The recorded confirmed nickname is You; other confirmation outcomes are not supplied');state.confirmedName='You';sound('confirm');return playClip('loading','transition',()=>playClip('intro','cinematic',()=>playClip('air-hold','jump-ready',()=>hold('jump-ready'))));case'jump-ready':return playClip('jump','cinematic',()=>showFrame(graph.posters[String(graph.acceleratePrompt)],'accelerate'));case'accelerate':return playClip('drive-one','recorded-drive',()=>showFrame(graph.posters[String(graph.brakePrompt)],'brake'));case'brake':return playClip('brake','recorded-drive',()=>playClip('drive-two','recorded-drive',()=>playClip('baja-cinematic','cinematic',()=>playClip('drive-three','recorded-drive',()=>hold('complete')))));}}
function back(){sound('back');if(state.screen==='settings'){state.screen=state.settingsReturn;mediaStill=false;refreshAmbience();still.hidden=true;slots[active].hidden=false;if(resumeAfterSettings)slots[active].play().catch(()=>{});if(state.screen==='setup')renderSurface();else bind();}else if(state.screen==='confirm-name'){state.screen='names';still.hidden=true;startNames();}else if(state.screen==='names'){startSetup();}else if(state.screen==='setup'){startTitle();}}
function bind(){controls.replaceChildren();switch(state.screen){
case'title':button('Start Game',[2730,1905,380,110],confirm);button('Accessibility and Settings',[3110,1905,640,110],openSettings);break;
case'setup':graph.setupFrames[state.mode].forEach((_,i)=>button(['Start Game','Accessibility','Settings','Graphics Mode'][i],[1056,826+i*102,1750,100],()=>{if(state.row===i)confirm();else selectRow(i);},()=>selectRow(i)));button('Previous Graphics Mode',[1970,1140,180,105],()=>{state.row=3;change(-1);});button('Next Graphics Mode',[2600,1140,180,105],()=>{state.row=3;change(1);});button('Reset to Default',[355,1935,390,115],()=>{state.mode=0;state.row=0;sound('change');renderSurface();});break;
case'names':{
button('Unrecorded nickname cell',[220,440,3410,1460],()=>unsupported('That nickname focus/result is not captured'));
graph.names.forEach((n,i)=>{if(n.page===state.page)button(n.name,n.box,()=>state.name===i?confirm():chooseName(i));});button('Names tab',[360,345,210,85],()=>unsupported('The Names tab is not opened in the source'));button('Nicknames tab',[575,345,350,85],()=>{});button('Scroll up',[3630,440,100,400],()=>scrollNames(-1));button('Scroll down',[3630,1370,100,550],()=>scrollNames(1));button('Select',[140,1940,230,125],confirm);break;}
case'confirm-name':button('Yes',[1230,1148,1380,110],confirm);button('No',[1250,1260,1340,100],back);break;
case'settings':{
const labels=['Difficulty','Accessibility','HUD and Gameplay','Controls','Advanced Controls','Audio','Video','Language Select','Extras'];labels.forEach((name,i)=>button(name,[360,502+i*96,735,96],()=>name==='Video'?sound('navigation'):unsupported(name+' settings destination is not recorded')));[['Brightness',504],['Graphics Mode',604],['Motion Blur',700],['Hot Wheels Chase Cam FOV',885],['Hot Wheels Far Chase Cam FOV',986]].forEach(([name,y])=>button(name,[1095,y,1640,95],()=>unsupported(name+' alternative/dialog is not recorded')));button('Back',[340,1985,180,120],back);break;}
case'jump-ready':button('Jump into the Horizon',[1380,1900,1120,180],confirm);break;
case'accelerate':button('Accelerate',[1330,1720,1300,280],confirm);break;
case'brake':button('Brake',[1320,1680,1350,300],confirm);break;
case'recorded-drive':if(mediaName[active]==='drive-two')button('Switch Camera',[1280,1690,1350,320],()=>unsupported('No alternate camera outcome is recorded'));break;
}}
function action(name){if(name==='fullscreen')return(document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()).catch(()=>{});if(name==='reset'&&state.screen==='setup'){state.mode=0;state.row=0;sound('change');return renderSurface();}if(name==='confirm')return confirm();if(name==='back')return back();if(name==='settings'&&state.screen==='title')return openSettings();if(name==='camera')return unsupported('No alternate camera view is supplied');if(name==='accelerate'&&state.screen==='accelerate'||name==='brake'&&state.screen==='brake')return confirm();if(name==='page-up'||name==='page-down'){if(state.screen==='names')scrollNames(name==='page-up'?-1:1);return;}if(['up','down','left','right'].includes(name)){const d=name==='up'||name==='left'?-1:1;if(state.screen==='setup'){if(name==='up'||name==='down')selectRow((state.row+d+4)%4);else if(state.row===3)change(d);}else if(state.screen==='names')moveName(name==='left'||name==='right'?d:0,name==='up'||name==='down'?d:0);else if(state.screen==='settings')unsupported('Other settings focus states are not supplied');}}
document.addEventListener('pointerdown',unlockAudio,{capture:true});document.addEventListener('keydown',e=>{if(['Home','F1','`'].includes(e.key))return;const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'confirm',' ':'confirm',Escape:'back',Backspace:'back',PageUp:'page-up',PageDown:'page-down',f:'fullscreen',F:'fullscreen',r:'reset',R:'reset',w:'accelerate',W:'accelerate',s:'brake',S:'brake',v:'camera',V:'camera'};if(!keys[e.key])return;e.preventDefault();unlockAudio();if(e.repeat&&performance.now()-lastInput<130)return;lastInput=performance.now();action(keys[e.key]);});stage.addEventListener('wheel',e=>{if(state.screen!=='names')return;e.preventDefault();if(performance.now()-lastInput<160)return;lastInput=performance.now();scrollNames(e.deltaY>0?1:-1);},{passive:false});
function pads(){if(destroyed)return;const now=new Set();for(const pad of navigator.getGamepads?.()||[]){if(!pad)continue;for(const[i,name]of Object.entries({0:'confirm',1:'back',2:'settings',3:'reset',6:'brake',7:'accelerate',12:'up',13:'down',14:'left',15:'right'})){if(pad.buttons[i]?.pressed){now.add(name);if(!previous.has(name)){unlockAudio();action(name);}}}for(const[axis,lo,hi]of[[0,'left','right'],[1,'up','down']])if(Math.abs(pad.axes[axis]||0)>.6){const name=pad.axes[axis]<0?lo:hi;now.add(name);if(!previous.has(name))action(name);}}previous=now;padPoll=requestAnimationFrame(pads);}pads();
stats.appReady=performance.now();window.simulation={ready:true,video:slots[0],get currentVideo(){return slots[active];},get currentClip(){return currentClip&&{...currentClip};},music:slots[1],click,stage,unlockAudio,performance:stats,get screen(){return state.screen;},get state(){return structuredClone(state);},reference:graph,input:{action,destroy(){destroyed=true;mediaEpoch++;renderEpoch++;cancelAnimationFrame(padPoll);if(frameTicket)slots[active].cancelVideoFrameCallback(frameTicket);loadAbort.forEach(a=>a?.abort());slots.forEach(v=>{v.pause();v.removeAttribute('src');v.load();});click.pause();ambience.pause();cache.clear();requestedSurface=null;hostObserver.disconnect();}}};
playClip('dashboard-launch','opening',startTitle);
