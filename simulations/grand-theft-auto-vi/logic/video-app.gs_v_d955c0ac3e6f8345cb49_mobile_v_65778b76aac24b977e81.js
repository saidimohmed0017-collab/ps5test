import {createMediaLoader} from './media-loader.js?gs_v=d955c0ac3e6f8345cb49';
// The recording supplies every visible screen. Navigation and saved choices

// are independent state; source-video time is only the renderer's asset address.

const BASE='/simulations/grand-theft-auto-vi/';

const [graph,mediaDefinition]=await Promise.all(['video-graph','media-states'].map(name=>fetch(BASE+'assets/'+name+'.json').then(r=>r.json())));

const stage=document.querySelector('#stage'),plane=document.querySelector('#plane'),controls=document.querySelector('#controls');

let stateFrame=document.querySelector('#state-frame'),video=document.querySelector('#footage');

const movies=new Map();

const sequences={...mediaDefinition.movies,...Object.fromEntries(Object.entries(mediaDefinition.transitions).map(([name,entry])=>['transition-'+name,entry.path]))};

for(const [name,path]of Object.entries(sequences)){

 const media=name==='opening'?video:document.createElement('video');media.className='original-sequence';media.playsInline=true;media.preload=name==='opening'?'auto':'none';media.disablePictureInPicture=true;media.dataset.originalAudio=String(!name.startsWith('transition-'));media.dataset.sourcePath=BASE+path;if(name==='opening'&&!media.hasAttribute('src'))media.src=BASE+path;

 if(name!=='opening'){media.hidden=true;stage.prepend(media);}movies.set(name,media);

}

const mediaLoader=createMediaLoader(BASE,mediaDefinition,movies,stage,()=>video);
const originalFrame=time=>mediaLoader.frame(time);
const voice=new Audio(),click=new Audio();voice.preload=click.preload='auto';

const fieldKey=(tab,label)=>tab+':'+label;

const sourceValues={};for(const frame of graph.settings)for(const row of frame.rows){const key=fieldKey(frame.tab,row.label);if(row.value!==null&&row.value!==''&&!Object.hasOwn(sourceValues,key))sourceValues[key]=row.value;}

const state={screen:'opening',navigation:0,textSize:0,subtitles:0,brightness:15,narration:false,tab:0,field:null,values:structuredClone(sourceValues),legal:0,healthSeen:false,privacy:false,terms:false,termsRow:0};

let epoch=0,frame=null,sourceTime=160/30,unlocked=false,previous=new Set(),raf,lastPadAction=0,actionId=0,renderEpoch=0,warningLock=false,promptPlayed=false,transitionLock=false,activeRange=null,externallyPaused=false,playbackPending=false;

const audit={actions:[],cues:[],voices:[],frames:[],sequences:[],limitations:graph.sourceInconsistencies};

const cueURLs=mediaLoader.cues;let cueGeneration=0,voiceGeneration=0;

const cueNames={navigation:'reference-navigation',selection:'reference-selection',confirm:'reference-confirmation',back:'reference-back',toggle:'reference-toggle',adjust:'reference-adjustment',textNav:'reference-text-navigation',subtitleNav:'reference-subtitle-navigation',textConfirm:'reference-text-confirmation',subtitleConfirm:'reference-subtitle-confirmation',brightnessConfirm:'reference-brightness-confirmation',finishConfirm:'reference-finish-confirmation',legalConfirm:'reference-legal-confirmation',privacyConfirm:'reference-privacy-confirmation',termsConfirm:'reference-terms-confirmation',startConfirm:'reference-start-confirmation'};

Object.assign(cueNames,{legalSelect:'reference-legal-selection',termsSelect:'reference-terms-selection',tab:'reference-tab',previewSelect:'reference-preview-selection',toggleOn:'reference-toggle-on'});

function sound(kind,id=actionId){const name=cueNames[kind];if(!name)return;if(audit.cues.some(c=>c.action===id))return;audit.cues.push({action:id,name,time:performance.now()});const generation=++cueGeneration;const play=url=>{if(generation!==cueGeneration)return;click.pause();click.src=url;click.currentTime=0;click.volume=master();click.play().catch(()=>{});};const url=cueURLs.get(name);if(url)play(url);else mediaLoader.cue(name).then(play).catch(e=>mediaLoader.stats.errors.push(String(e)));}
function stopVoice(){voiceGeneration++;voice.pause();}
function master(){const value=state.values[fieldKey(6,'Master Volume')];return typeof value==='number'?Math.min(1,value/10):1;}

function unlockAudio(){unlocked=true;if(!video.hidden&&video.dataset.originalAudio==='true')video.muted=false;}

function rectStyle(node,[x,y,w,h]){Object.assign(node.style,{left:x/19.2+'%',top:y/10.8+'%',width:w/19.2+'%',height:h/10.8+'%'});}

function control(label,rect,fn,disabled=false,type='button'){

 const node=document.createElement(type);if(type==='button')node.type='button';node.setAttribute('aria-label',label);node.disabled=disabled;rectStyle(node,rect);

 if(type==='button')node.addEventListener('click',()=>{unlockAudio();fn();});controls.append(node);return node;

}

function setScreen(name){state.screen=name;render();}

function addFooter(continueFn,backFn){if(continueFn)control('Continue',backFn?graph.controls['finish-continue']:graph.controls.continue,continueFn);if(backFn)control('Back',graph.controls.back,backFn);}

function voiceClip(name){stopVoice();const generation=voiceGeneration;voice.dataset.source=name;voice.volume=master();audit.voices.push({name,time:performance.now()});const play=url=>{if(generation!==voiceGeneration)return;voice.src=url;voice.currentTime=0;voice.play().catch(()=>{});};const url=cueURLs.get(name);if(url)play(url);else mediaLoader.cue(name).then(play).catch(e=>mediaLoader.stats.errors.push(String(e)));}

async function playSequence(name,then){

 const mine=++epoch,target=movies.get(name);++renderEpoch;stopVoice();controls.inert=true;playbackPending=true;

 await mediaLoader.video(name);

 if(target.currentTime>.001)await new Promise(resolve=>{target.addEventListener('seeked',resolve,{once:true});target.currentTime=0;});

 if(mine!==epoch){playbackPending=false;return;}

 const duration=name==='opening'?16.5-160/30:name==='rockstar'?16:name==='cinematic'?240:(()=>{const r=mediaDefinition.transitions[name.slice(11)].source;return r[1]-r[0];})();
 target.dataset.sourceDuration=String(duration);
 const finish=()=>{if(activeRange?.token!==mine)return;audit.sequences.push({event:'end',name,time:target.currentTime,declaredDuration:duration});activeRange=null;target.pause();target.onended=null;then?.();};
 activeRange={token:mine,target,duration};
 audit.sequences.push({event:'start',name,declaredDuration:duration});
 target.volume=master();target.muted=target.dataset.originalAudio!=='true'||!unlocked;target.onended=finish;
 // Lossless AV1 cuts retain decoding preroll/trailing packets. Some browsers
 // expand their reported duration while decoding those packets. Stop on the
 // final frame of the declared original interval, rather than showing them.
 if(target.requestVideoFrameCallback){let nextDecoded=false;const watch=(_now,metadata)=>{if(activeRange?.token!==mine)return;if(!nextDecoded&&duration-metadata.mediaTime<1.5){nextDecoded=true;if(name==='opening'){for(const t of [18,21])mediaLoader.warmFrame(t,true);mediaLoader.warmVideo('rockstar');}if(name==='rockstar')for(const t of graph.setup.navigation)mediaLoader.warmFrame(t,true);}if(metadata.mediaTime>=duration-1/30-.0005)finish();else target.requestVideoFrameCallback(watch);};target.requestVideoFrameCallback(watch);}
 else target.ontimeupdate=()=>{if(target.currentTime>=duration-.025)finish();};
 const boundary=()=>{if(activeRange?.token!==mine)return;if(target.currentTime>=duration-.001)finish();else requestAnimationFrame(boundary);};requestAnimationFrame(boundary);

 for(const media of movies.values()){media.hidden=media!==target;if(media!==target)media.pause();}

 video=target;plane.hidden=true;video.hidden=false;

 playbackPending=false;
 if(!externallyPaused)video.play().catch(async e=>{if(e.name==='NotAllowedError'){video.muted=true;await video.play().catch(()=>{});}});
 if(target.requestVideoFrameCallback)target.requestVideoFrameCallback(()=>scheduleWarm(name));else requestAnimationFrame(()=>scheduleWarm(name));

}

function mainClip(name,next){return playSequence(name,()=>{if(next)setScreen(next);else state.screen='cinematic-complete';});}

async function seek(t){

 const mine=++renderEpoch;sourceTime=t;controls.inert=true;let image;try{image=await originalFrame(t);}catch(e){if(e.name==='AbortError'||window.GameSimuMedia?.stats.disposed)return;throw e;}if(mine!==renderEpoch)return;

 if(stateFrame!==image){stateFrame.replaceWith(image);stateFrame=image;}

 for(const media of movies.values()){media.pause();media.hidden=true;}

 plane.hidden=false;controls.inert=false;audit.frames.push({source:t,screen:state.screen,time:performance.now()});scheduleWarm(state.screen);

}

function playMenuRange(start,end,then){

 const found=Object.entries(mediaDefinition.transitions).find(([,entry])=>Math.abs(entry.source[0]-start)<.001&&Math.abs(entry.source[1]-end)<.001);

 if(!found)throw new Error('No recorded transition for '+start+'–'+end);

 return playSequence('transition-'+found[0],then);

}

// All transitions are original frames played at their original rate. There is

// no CSS/canvas recreation of fades, controls, fonts or source animation.

function referenceTransition(kind,target){

 const ranges={'navigation-next':[51.62,51.94],'text-next':[58.17,58.55],'subtitles-next':[62.575,64.4],'settings-back':[153.625,155.25]};

 const range=ranges[kind];if(range)recordedTransition(...range,target);else setScreen(target);

}

function recordedTransition(start,end,target){transitionLock=true;controls.replaceChildren();playMenuRange(start,end,()=>{transitionLock=false;setScreen(target);});}

function chooseFrame(tab,label){

 let candidates=graph.settings.filter(f=>f.tab===tab&&(!label||f.field===label));if(!candidates.length)candidates=graph.settings.filter(f=>f.tab===tab);if(!candidates.length)return null;

 const desired=state.values[fieldKey(tab,label)];return candidates.find(f=>f.value===desired)||candidates[0];

}

function variants(label){const values=[];for(const f of graph.settings)if(f.tab===state.tab&&f.field===label&&f.value!==null&&f.value!==''&&!values.includes(f.value))values.push(f.value);return values.every(v=>typeof v==='number')?values.sort((a,b)=>a-b):values;}

function showSettings(){

 frame=chooseFrame(state.tab,state.field);if(!frame)return;state.field=frame.field;seek(frame.time);

 graph.tabRects.forEach((rect,i)=>control(['Control Scheme','Controller','Gameplay','Display','UI','Camera','Audio'][i],rect,()=>act('tab',i)));

 control('Previous category',[30,77,37,37],()=>act('tab',(state.tab+6)%7));control('Next category',[932,77,42,37],()=>act('tab',(state.tab+1)%7));

 const fields=new Set(graph.fields[state.tab]);

 for(const row of frame.rows){if(!fields.has(row.label))continue;

  control(row.label,row.rect,()=>act('field',row.label));

  if(row.type==='toggle')control('Change '+row.label,[790,row.rect[1]+12,151,44],()=>act('adjust',{label:row.label,delta:1}));

  else if(row.type==='range'){

   const positions=graph.valueKnobs?.[fieldKey(state.tab,row.label)];
   if(positions){const range=control('Change '+row.label,[665,row.rect[1]+16,195,36],()=>{});range.addEventListener('pointerdown',event=>{const bounds=plane.getBoundingClientRect(),x=(event.clientX-bounds.left)*1920/bounds.width,closest=Object.entries(positions).sort((a,b)=>Math.abs(a[1]-x)-Math.abs(b[1]-x))[0];if(closest&&Math.abs(closest[1]-x)<=9)act('range',{label:row.label,value:+closest[0]});else audit.limitations.push('That slider position is not available in the recording.');});}

  }else if(variants(row.label).length>1){control('Previous '+row.label,[877,row.rect[1]+16,31,36],()=>act('adjust',{label:row.label,delta:-1}));control('Next '+row.label,[916,row.rect[1]+16,31,36],()=>act('adjust',{label:row.label,delta:1}));}

 }

 const selected=frame.rows.find(r=>r.selected),selectOnly=selected&&['Brightness Calibration','Safe Zone'].includes(selected.label);

 control('Restore All',selectOnly?[1470,1014,177,44]:[1362,1014,185,44],()=>act('restore-all'));

 if(selectOnly)control('Select',[1652,1014,119,44],()=>act('confirm'));else control('Restore Default',[1549,1014,218,44],()=>act('restore'));

 control('Back',graph.controls.back,()=>act('back'));

}

function render(){

 epoch++;warningLock=false;video.pause();video.onended=null;stopVoice();controls.replaceChildren();frame=null;

 if(state.screen==='opening')return mainClip('opening','narration');

 if(state.screen==='rockstar')return mainClip('rockstar','navigation');

 if(state.screen==='cinematic')return mainClip('cinematic',null);

 controls.inert=true;

 if(state.screen==='narration'){

  seek(state.narration?21:18);control('Screen Narration ('+(state.narration?'On':'Off')+')',graph.controls.narration,()=>act('narration'));addFooter(()=>act('confirm'));if(!promptPlayed){promptPlayed=true;voiceClip('reference-narration-prompt');}return;

 }

 if(['navigation','text-size','subtitles'].includes(state.screen)){

  const key=state.screen==='navigation'?'navigation':state.screen==='text-size'?'textSize':'subtitles';seek(graph.setup[state.screen][state[key]]);

  control('Previous '+state.screen,graph.controls['setup-left'],()=>act('left'));control('Next '+state.screen,graph.controls['setup-right'],()=>act('right'));addFooter(()=>act('confirm'),state.screen==='navigation'?null:()=>act('back'));return;

 }

 if(state.screen==='brightness'){

  seek(65);control('Continue',graph.controls['brightness-continue'],()=>act('confirm'));control('Restore Default',graph.controls['brightness-default'],()=>act('brightness-default'));control('Back',graph.controls.back,()=>act('back'));return;

 }

 if(state.screen==='finish'){

  seek(71);control('Settings',graph.controls['finish-settings'],()=>act('settings'));control('Continue',graph.controls['finish-continue'],()=>act('confirm'));control('Back',graph.controls.back,()=>act('back'));return;

 }

 if(state.screen==='settings')return showSettings();

 if(state.screen==='legal'){

  seek(state.legal===0?157:state.legal===1?(state.healthSeen?164.6:160):165);

  control('Copyright',graph.controls['legal-copyright'],()=>act('legal',0));control('Photosensitivity Health Warning',graph.controls['legal-health'],()=>act('legal',1));control('Next',graph.controls['legal-next'],()=>act('confirm'),!state.healthSeen);control('Back',graph.controls.back,()=>act('back'));

  if(state.legal===1&&!state.healthSeen){warningLock=true;playMenuRange(158.92,164.6,()=>{state.healthSeen=true;warningLock=false;render();});}return;

 }

 if(state.screen==='terms'){

  const t=state.termsRow===2&&state.privacy&&state.terms?171:state.termsRow===1?(state.terms?170.78:170):(state.privacy?169.8:168);seek(t);

  for(const [key,label]of [['privacy','Privacy Policy'],['terms','Terms of Service']]){const box=control(label,graph.controls[key],()=>{},false,'input');box.type='checkbox';box.checked=state[key];box.addEventListener('focus',()=>{state.termsRow=key==='privacy'?0:1;});box.addEventListener('change',()=>act('checkbox',key));}

  control('Confirm',graph.controls['terms-confirm'],()=>{state.termsRow=2;act('confirm');},!(state.privacy&&state.terms));control('Back',graph.controls.back,()=>act('back'));return;

 }

}

function act(name,arg){

 unlockAudio();actionId++;audit.actions.push({id:actionId,name,arg,time:performance.now()});if(audit.actions.length>500)audit.actions.shift();

 if(name==='fullscreen'){(document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()).catch(()=>{});return;}

 if(['opening','rockstar','cinematic','cinematic-complete'].includes(state.screen))return;

 if(warningLock||transitionLock)return;

 if(name==='narration'){state.narration=!state.narration;render();if(state.narration)voiceClip('reference-narration-on');return;}

 if(name==='tab'){state.tab=arg;state.field=graph.fields[arg][0];sound('tab');render();return;}

 if(name==='field'){state.field=arg;sound(state.tab===0?'previewSelect':'selection');render();return;}

 if(name==='settings'&&state.screen==='finish'){state.tab=0;state.field=graph.fields[0][0];recordedTransition(73.0,74.3,'settings');return;}

 if(name==='legal'){state.legal=arg;sound('legalSelect');render();return;}

 if(name==='checkbox'){

  if((arg==='terms'&&!state.privacy)||(arg==='privacy'&&state.terms)){audit.limitations.push('The reference does not contain the privacy-unchecked / terms-checked screen. That combination is unsupported.');render();return;}

  state.termsRow=arg==='privacy'?0:1;state[arg]=!state[arg];sound(arg==='privacy'?'privacyConfirm':'termsConfirm');render();return;

 }

 if(name==='brightness-default'&&state.screen==='brightness'){state.brightness=15;return;}

 if(state.screen==='settings'){

  if(name==='l1'||name==='r1')return act('tab',(state.tab+(name==='r1'?1:6))%7);

  if(name==='up'||name==='down'){const list=graph.fields[state.tab],at=list.indexOf(state.field);return act('field',list[Math.max(0,Math.min(list.length-1,at+(name==='down'?1:-1)))]);}

  if(name==='left'||name==='right'||name==='confirm')return act('adjust',{label:state.field,delta:name==='left'?-1:1});

  if(name==='range'||name==='adjust'){

   const label=arg.label,key=fieldKey(state.tab,label),options=variants(label),row=frame?.rows.find(r=>r.label===label);let value=state.values[key];

   if(name==='range'&&options.length>1)value=options.reduce((a,b)=>Math.abs(b-arg.value)<Math.abs(a-arg.value)?b:a);

   else if(row?.type==='toggle'){

    if(!options.includes(!value)){audit.limitations.push('No captured opposite state for '+label);return;}

    value=!value;

   }

   else if(options.length>1){const at=options.indexOf(value);value=options[Math.max(0,Math.min(options.length-1,at+arg.delta))];}

   else if(label==='Brightness Calibration'){state.screen='brightness';state.returnToSettings=true;render();return;}

   else return; // The footage does not establish unrecorded alternatives.

   state.values[key]=value;state.field=label;sound(row?.type==='range'?'adjust':row?.type==='toggle'?(value?'toggleOn':'toggle'):'navigation');render();return;

  }

  if(name==='restore'){const key=fieldKey(state.tab,state.field);state.values[key]=structuredClone(sourceValues[key]);render();return;}

  if(name==='restore-all'){state.values=structuredClone(sourceValues);render();return;}

 }

 if((name==='left'||name==='right')&&['navigation','text-size','subtitles'].includes(state.screen)){

  const key=state.screen==='navigation'?'navigation':state.screen==='text-size'?'textSize':'subtitles',list=graph.setup[state.screen];state[key]=(state[key]+(name==='right'?1:list.length-1))%list.length;sound(state.screen==='text-size'?'textNav':state.screen==='subtitles'?'subtitleNav':'navigation');render();return;

 }

 if(state.screen==='terms'&&(name==='up'||name==='down')){state.termsRow=(state.termsRow+(name==='down'?1:2))%3;sound('termsSelect');render();return;}

 if(state.screen==='legal'&&(name==='up'||name==='down')){state.legal=Math.max(0,Math.min(state.healthSeen?2:1,state.legal+(name==='down'?1:-1)));sound('legalSelect');render();return;}

 if(name==='confirm'){

  if(state.screen==='narration'){setScreen('rockstar');return;}

  if(state.screen==='terms'){

   if(state.termsRow<2)return act('checkbox',state.termsRow===0?'privacy':'terms');

   if(!state.privacy||!state.terms)return;sound('startConfirm');controls.replaceChildren();playMenuRange(171.975,172.98,()=>setScreen('cinematic'));return;

  }

  if(state.screen==='legal'){if(!state.healthSeen)return;state.termsRow=0;sound('legalConfirm');recordedTransition(166.14,168.0,'terms');return;}

  if(state.screen==='finish'){state.legal=0;sound('finishConfirm');recordedTransition(156.04,157.15,'legal');return;}

  if(state.screen==='brightness'&&state.returnToSettings){state.returnToSettings=false;state.screen='settings';sound('brightnessConfirm');render();return;}

  const next={'navigation':'text-size','text-size':'subtitles','subtitles':'brightness','brightness':'finish'}[state.screen];if(next){const old=state.screen;sound(old==='text-size'?'textConfirm':old==='subtitles'?'subtitleConfirm':old==='brightness'?'brightnessConfirm':'confirm');if(old==='brightness')recordedTransition(65.975,67.4,next);else referenceTransition(old==='navigation'?'navigation-next':old==='text-size'?'text-next':'subtitles-next',next);}return;

 }

 if(name==='back'){

  const back={'settings':'finish','finish':'brightness','brightness':state.returnToSettings?'settings':'subtitles','subtitles':'text-size','text-size':'navigation','legal':'finish','terms':'legal'}[state.screen];

  if(back){sound('back');if(state.screen==='settings')referenceTransition('settings-back',back);else setScreen(back);}return;

 }

}

let warmScheduled=false,desiredWarm=null;
function scheduleWarm(screen){
 desiredWarm=screen;if(warmScheduled)return;warmScheduled=true;
 const run=()=>{warmScheduled=false;const screen=desiredWarm;
  const frames=[],videos=[],sounds=[];
  if(screen==='opening'){frames.push(18,21);sounds.push('reference-narration-prompt','reference-narration-on');}
  if(screen==='narration'){frames.push(37.8);videos.push('rockstar');}
  if(screen==='rockstar'){frames.push(...graph.setup.navigation);videos.push('transition-navigation');sounds.push('reference-navigation','reference-confirmation');}
  if(['navigation','text-size','subtitles'].includes(screen)){const key=screen==='navigation'?'navigation':screen==='text-size'?'textSize':'subtitles',values=graph.setup[screen],at=state[key];frames.push(values[(at+1)%values.length],values[(at+values.length-1)%values.length]);const next=screen==='navigation'?graph.setup['text-size'][state.textSize]:screen==='text-size'?graph.setup.subtitles[state.subtitles]:65;frames.push(next);videos.push('transition-'+(screen==='navigation'?'navigation':screen==='text-size'?'text':'subtitles'));sounds.push(...(screen==='navigation'?['reference-navigation','reference-confirmation']:screen==='text-size'?['reference-text-navigation','reference-text-confirmation','reference-back']:['reference-subtitle-navigation','reference-subtitle-confirmation','reference-back']));}
  if(screen==='brightness'){frames.push(71);videos.push('transition-brightness');sounds.push('reference-brightness-confirmation','reference-back');}
  if(screen==='finish'){frames.push(75,157);videos.push('transition-settings-open','transition-finish');sounds.push('reference-finish-confirmation','reference-back');}
  if(screen==='settings'){const fields=graph.fields[state.tab],at=fields.indexOf(state.field);for(const label of [fields[at+1],fields[at-1]])if(label)frames.push(chooseFrame(state.tab,label)?.time);frames.push(71);videos.push('transition-settings-back');sounds.push('reference-tab','reference-selection','reference-preview-selection','reference-adjustment','reference-toggle','reference-toggle-on','reference-back');}
  if(screen==='legal'){frames.push(160,164.6,165,168);videos.push('transition-warning','transition-legal','cinematic');sounds.push('reference-legal-selection','reference-legal-confirmation');}
  if(screen==='terms'){frames.push(169.8,170,170.78,171);videos.push('transition-terms','cinematic');sounds.push('reference-privacy-confirmation','reference-terms-confirmation','reference-terms-selection','reference-start-confirmation');}
  for(const name of sounds)mediaLoader.warmCue(name);for(const time of frames)mediaLoader.warmFrame(time);for(const name of videos)mediaLoader.warmVideo(name);
  if(screen==='narration')mediaLoader.releaseVideo('opening');if(screen==='navigation')mediaLoader.releaseVideo('rockstar');
 };
 if(window.requestIdleCallback)requestIdleCallback(run,{timeout:250});else setTimeout(run,0);
}

const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'confirm',' ':'confirm',Escape:'back',Backspace:'back',q:'l1',e:'r1',s:'settings',o:'settings',f:'fullscreen',F:'fullscreen',x:'narration',y:'restore-all'};

document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const name=e.key==='x'?(state.screen==='narration'?'narration':'restore'):keys[e.key];if(name){e.preventDefault();act(name);}});

document.addEventListener('pointerdown',unlockAudio,{capture:true});

stage.addEventListener('wheel',e=>{if(state.screen==='settings'){e.preventDefault();act(e.deltaY>0?'down':'up');}},{passive:false});

function poll(now){if(!document.hidden){const pad=[...(navigator.getGamepads?.()||[])].find(p=>p?.connected&&p.mapping==='standard'),current=new Set();if(pad){const map={0:'confirm',1:'back',2:state.screen==='narration'?'narration':'restore',3:'restore-all',4:'l1',5:'r1',9:'settings',12:'up',13:'down',14:'left',15:'right'};for(const [i,name]of Object.entries(map))if(pad.buttons[i]?.pressed)current.add(name);if(Math.abs(pad.axes[0])>.6)current.add(pad.axes[0]>0?'right':'left');else if(Math.abs(pad.axes[1])>.6)current.add(pad.axes[1]>0?'down':'up');}for(const name of current)if(!previous.has(name)||(['up','down','left','right'].includes(name)&&now-lastPadAction>180)){act(name);lastPadAction=now;}previous=current;}raf=requestAnimationFrame(poll);}

// The existing browser-game host pauses/resumes one media surface. Route those

// operations to the active original sequence, including the warning countdown.

const mediaSurface=new Proxy(video,{get(_target,key){if(key==='duration')return +(video.dataset.sourceDuration||video.duration);if(key==='paused')return playbackPending&&!externallyPaused?false:video.paused;if(key==='play')return()=>{externallyPaused=false;return playbackPending?Promise.resolve():video.play();};if(key==='pause')return()=>{externallyPaused=true;for(const media of movies.values())media.pause();};if(key==='addEventListener')return(name,fn,opts)=>{for(const media of movies.values())media.addEventListener(name,fn,opts);};const value=Reflect.get(video,key,video);return typeof value==='function'?value.bind(video):value;},set(_target,key,value){return Reflect.set(video,key,value,video);}});

// Only the original opening needs a decoded frame before the host can mount.
await mediaLoader.video('opening');

window.simulation={get screen(){return state.screen;},state,stage,video:mediaSurface,music:voice,click,ready:true,unlockAudio,input:{action:act,destroy(){epoch++;renderEpoch++;activeRange=null;stopVoice();cancelAnimationFrame(raf);for(const el of movies.values()){el.pause();el.removeAttribute('src');el.load();}mediaLoader.dispose();}},audit,graph,performance:mediaLoader.stats,get frameSource(){return sourceTime;},mediaDefinition,reference:{verifiedOfficialFootage:false,width:3840,height:2160,fps:30,window:[173,413]}};

render();raf=requestAnimationFrame(poll);

