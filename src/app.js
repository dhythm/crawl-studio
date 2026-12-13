const domAll=(q,root=document)=>Array.from(root.querySelectorAll(q));
function icon(name){
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const use=document.createElementNS(s.namespaceURI,'use');
 s.setAttribute('class','ico');s.setAttribute('aria-hidden','true');use.setAttribute('href','#i-'+name);
 s.append(use);return s
}
for(let e of domAll('[data-ico]'))e.replaceWith(icon(e.dataset.ico));
function changeIcon(el,ico,label,title=label){
 el.replaceChildren(icon(ico));el.title=title;el.setAttribute('aria-label',label)
}
const pad=n=>String(n).padStart(2,'0');
function clock(t,ceil=false){
 const s=ceil?Math.ceil(t-1e-6):Math.max(0,Math.floor(t+1e-6));
 return (s>=3600?Math.floor(s/3600)+':':'')+pad(Math.floor((s%3600)/60))+':'+pad(s%60);
}
const mb=bytes=>bytes>1e9?(bytes/1e9).toFixed(2)+' GB':(bytes/1e6).toFixed(bytes<1e7?1:0)+' MB';
const titleOf=o=>(o.title.trim()||o.logo.trim()||o.episode.trim()||'星空のプロローグ').replace(/[\x00-\x1f\\/:*?"<>|]/g,'-').slice(0,64);
function saveLink(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),75000)
}
const KEY='crawl.studio.ja.v1';
let cfg={...TEMPLATE},recalled=false,remind=false;
try{
 const prev=localStorage.getItem(KEY);
 if(prev){
  const draft=JSON.parse(prev);
  if(!draft.flow&&draft.align==='justify')draft.align=TEMPLATE.align;
  cfg=fromObject(draft);recalled=true;if(cfg.music==='file'){cfg.music='off';remind=true}
 }
}catch{}
let toastId;
function say(text,delay=3700){
 clearTimeout(toastId);let el=$('toast');el.textContent=text;el.hidden=false;toastId=setTimeout(()=>el.hidden=true,delay)
}
function stateLabel(s,checked=true){$('draftState').replaceChildren(...(checked?[icon('check')]:[]),document.createTextNode(s))}
function persist(){
 try{localStorage.setItem(KEY,JSON.stringify(cfg));stateLabel(cfg.music==='file'?'原稿と設定を自動保存済み':'自動保存済み')}
 catch{stateLabel('自動保存オフ',false)}
}
let m=model(cfg),images=null,film=null,cursor=0,poster=true,playing=false,starting=false,silent=false;
let playToken=0,playTimer=null,pauseMusic=null,playAt=0,epoch=0,previewGain=null,clockAudio=false,playLevel=78;
let painting=false,renderAbort=null,needsSave=null,thumbTimer=null,editable=null;
const ranges={speed:v=>v.toFixed(2)+' ×',size:v=>v+'%',tilt:v=>Math.round((v-42)/30*100)+'%',stars:v=>v+'%',volume:v=>v+'%'};
function updateRange(key){
 const el=$(key),v=cfg[key];el.value=v;
 const ratio=(v-el.min)/(el.max-el.min)*100;el.style.setProperty('--ratio',ratio+'%');
 $(key+'Val').textContent=ranges[key](v)
}
function toggles(){
 for(const k of ['music','align','flow','color','res','fps']){
  let val=k==='res'?cfg.resolution:cfg[k];
  for(const el of domAll('[data-'+k+']')){
   el.setAttribute('aria-pressed',String(val)===el.dataset[k]?'true':'false');
   if(k==='color')el.style.setProperty('--tone',el.dataset.color)
  }
 }
 $('color').value=cfg.color;$('colorVal').textContent=cfg.color.toUpperCase();$('planet').checked=cfg.planet;
 $('volume').disabled=cfg.music==='off';
 $('audioName').textContent=localMusic?.name||'音楽ファイルを選ぶ';
 $('replaceSong').hidden=!localMusic;
 $('musicHint').textContent=cfg.music==='off'?'音声トラックを付けずに保存します。':cfg.music==='file'?'動画より短い曲は繰り返し、終わりに向けて音が小さくなります。':'冒頭と終盤の映像に合わせて曲の長さが変わります。';
 const mute=silent||cfg.music==='off'||cfg.volume===0;
 $('mute').disabled=cfg.music==='off'||cfg.volume===0;
 changeIcon($('mute'),mute?'mute':'sound',mute?'プレビューの消音を解除':'プレビューを消音',mute?'プレビューの消音を解除（M）':'プレビューを消音（M）');
 for(let key in ranges)updateRange(key);
}
function fill(){
 for(const k of textKeys){$(k).maxLength=lengths[k];$(k).value=cfg[k]}
 $('bigStory').maxLength=lengths.story;toggles()
}
function updateInfo(){
 const {w,h,fps}=quality(m);
 $('formatValue').textContent=w+' × '+h+'　'+fps+' fps';$('duration').textContent=clock(m.duration,true);
 $('time').max=m.duration;
 $('count').textContent=letters(cfg.story.replace(/\n/g,'')).length+'文字・映像 '+m.bodyLines+'行';
 $('flowHint').textContent=cfg.flow==='pack'?'途中の改行をつなぎ、空行で段落を分けます。':'入力した改行を残し、長い行だけ折り返します。';
 $('bigCount').textContent=$('count').textContent+'　全体 '+clock(m.duration,true);
 $('showExport').disabled=!film||m.empty||painting;
 $('format').disabled=!film||m.empty||painting;$('blank').hidden=!m.empty;
 $('play').disabled=!film||m.empty||painting;
 for(let id of ['back','ahead','restart','time'])$(id).disabled=!film||m.empty;
 $('cues').replaceChildren(...m.chapters.slice(1).map(c=>{let b=document.createElement('b');b.style.left=c.time/m.duration*100+'%';return b}))
}
function displayThumb(canvas,shot,cover=false){
 const c=canvas.getContext('2d',{alpha:false});
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(cover)c.drawImage(shot,250,30,1418,1050,0,0,canvas.width,canvas.height);
 else c.drawImage(shot,0,0,canvas.width,canvas.height)
}
function refreshThumbs(){
 clearTimeout(thumbTimer);
 if(!film||painting)return;
 let thumbs=[];
 if(!m.empty){
  for(const chap of m.chapters){
   let el=document.createElement('button');el.className='scene';el.dataset.key=chap.key;
   el.title=chap.label+'の冒頭から確認';el.setAttribute('aria-label',chap.label+'のプレビューへ移動');
   let thumb=document.createElement('canvas');thumb.width=480;thumb.height=270;
   film.render(m,chap.shot);displayThumb(thumb,film.canvas);
   let cap=document.createElement('span');cap.className='cap';
   let label=document.createElement('span');label.textContent=chap.label;
   let time=document.createElement('time');time.textContent=clock(chap.time);cap.append(label,time);
   el.append(thumb,cap);el.addEventListener('click',()=>{
    const target=m.chapters.find(c=>c.key===chap.key);
    if(!target)return;
    if(playing)seek(target.time,true);
    else{pause();poster=target.key;cursor=target.time;repaint()}
   });thumbs.push(el)
  }
 }
 $('scenes').replaceChildren(...thumbs);repaint()
}
function displayTime(){
 let t=poster===true?0:cursor;
 $('time').value=t;
 $('railProgress').style.width=limit(t/m.duration)*100+'%';
 const stamp=t>=m.duration?clock(m.duration,true):clock(t);
 $('current').textContent=stamp;
 $('time').setAttribute('aria-valuetext',stamp+' / '+clock(m.duration,true));
 let current=poster===true?null:m.chapters.filter(c=>c.time<=t).at(-1)?.key;
 for(const btn of $('scenes').children){
  const sel=String(btn.dataset.key===current);
  if(btn.getAttribute('aria-current')!==sel)btn.setAttribute('aria-current',sel)
 }
}
function repaint(){
 let at=poster===true?m.hero:poster?(m.chapters.find(c=>c.key===poster)?.shot??cursor):cursor;
 film?.render(m,at);displayTime()
}
function atField(key,caret){
 if(key==='intro'&&m.lead)return m.lead*.48;
 if(key==='logo'&&m.ident)return m.lead+1.02;
 if(key==='planet')return m.duration-(cfg.planet?1.45:1.66);
 if(key==='title'||key==='episode'){
  const row=m.lines.find(l=>l.type===(key==='title'?'heading':'chapter'));
  if(row)return m.atZ(row.index+3.28);
 }
 if(key==='story'&&m.bodyLines){
  let line=m.lines.filter(l=>l.type==='body'&&l.offset<=(caret??0)).at(-1);
  if(line)return m.atZ(line.index+2.33)
 }
 return m.hero
}
function rebuild(field,caret,keep=false){
 const old=m; m=model(cfg);
 if(keep){cursor=Math.min(cursor,m.duration)}
 else if(field){
  poster=false;
  if(['speed','tilt','stars','color','size','align'].includes(field)){
   const good=cursor>old.cStart+1.5&&cursor<old.endStart-.6;
   if(good&&field!=='size')cursor=limit(m.atZ(old.frameZ(cursor)),0,m.duration);
   else if(field==='color'&&old.ident&&cursor>=old.lead&&cursor<old.cStart)cursor=m.lead+1.12;
   else cursor=m.hero;
  }else{
   const jump=['intro','logo'].includes(field)?m.chapters.find(c=>c.key===field):null;
   if(jump){poster=field;cursor=jump.time}
   else cursor=atField(field,caret);
  }
 }else{poster=true;cursor=0}
 updateInfo();toggles();repaint();persist();
 clearTimeout(thumbTimer);thumbTimer=setTimeout(refreshThumbs,190);
}
function edited(field,caret){
 pause();clearTimeout(needsSave);editable={field,caret};
 needsSave=setTimeout(flushEditor,88)
}
function flushEditor(){
 clearTimeout(needsSave);
 if(editable){const {field,caret}=editable;editable=null;rebuild(field,caret)}
}
function statusPlay(){
 changeIcon($('play'),playing||starting?'pause':'play',playing||starting?'一時停止':'再生',playing||starting?'一時停止（スペース）':'再生（スペース）')
}
function liveTime(){
 if(!playing)return cursor;
 return Math.min(m.duration,playAt+Math.max(0,(clockAudio?monitor.currentTime:performance.now()/1000)-epoch))
}
function pause(){
 if(playing)cursor=liveTime();playing=false;starting=false;
 playToken++;clearTimeout(playTimer);
 if(pauseMusic){pauseMusic();pauseMusic=null}
 if(previewGain){previewGain.disconnect();previewGain=null}
 statusPlay();$('theater').classList.remove('hiding')
}
function renderFrame(token){
 if(!playing||token!==playToken)return;
 cursor=liveTime();
 const frame=Math.min(m.frames-1,Math.floor(cursor*m.cfg.fps));
 try{film.render(m,frame/m.cfg.fps);displayTime()}catch(e){pause();say(e.message,7000);return}
 if(cursor>=m.duration-.0001){pause();cursor=m.duration;displayTime();return}
 let next=(frame+1)/m.cfg.fps;
 playTimer=setTimeout(()=>renderFrame(token),Math.max(1,(next-liveTime())*1000-.85))
}
async function play(from=cursor){
 flushEditor();if(!film||m.empty||painting)return;
 pause();const startToken=playToken;starting=true;statusPlay();
 if(poster===true||from>=m.duration-.026)from=0;
 poster=false;cursor=from;clockAudio=false;
 if(cfg.music!=='off'&&cfg.volume>0)try{
  if(!monitor)monitor=new AudioContext({sampleRate:RATE});
  const [b]=await Promise.all([soundtrack(m),monitor.resume()]);
  if(startToken!==playToken)return;
  epoch=monitor.currentTime+.025;previewGain=monitor.createGain();
  playLevel=cfg.volume;previewGain.gain.value=silent?0:1;previewGain.connect(monitor.destination);
  pauseMusic=scheduleMusic(monitor,previewGain,epoch,from,m,b);
  clockAudio=true
 }catch(e){if(startToken!==playToken)return;say(e.message||'プレビューを消音で再生します。',5200)}
 if(!clockAudio)epoch=performance.now()/1000;
 starting=false;playing=true;playAt=from;renderFrame(startToken);autoHide()
}
function seek(t,resume=false){
 flushEditor();if(!film||m.empty||painting)return;
 pause();poster=false;cursor=limit(t,0,m.duration);repaint();
 if(resume&&cursor<m.duration)play(cursor)
}
function toggle(){if(playing||starting){pause();repaint()}else play()}
let scrubbing=false,keepPlaying=false;
$('time').onpointerdown=()=>{scrubbing=true;keepPlaying=playing};
$('time').oninput=()=>{if(!scrubbing){keepPlaying=playing;scrubbing=true}seek(+$('time').value)};
function scrubEnd(){if(scrubbing){scrubbing=false;if(keepPlaying&&cursor<m.duration&&!playing&&!starting)play()}}
$('time').onchange=scrubEnd;$('time').onpointercancel=scrubEnd;
window.addEventListener('pointerup',()=>{if(scrubbing)setTimeout(scrubEnd,0)});
$('time').onpointermove=e=>{
 if(e.pointerType!=='mouse')return;
 let rect=$('time').getBoundingClientRect(),x=limit((e.clientX-rect.left)/rect.width),el=$('hoverTime');
 el.hidden=false;el.textContent=clock(m.duration*x);el.style.left=limit(x*100,4,96)+'%'
};
$('time').onpointerleave=()=>$('hoverTime').hidden=true;
$('play').onclick=toggle;
$('restart').onclick=()=>{seek(0);play(0)};
$('back').onclick=()=>seek(liveTime()-5,playing);$('ahead').onclick=()=>seek(liveTime()+5,playing);
$('mute').onclick=()=>{
 silent=!silent;toggles();
 if(previewGain)previewGain.gain.setTargetAtTime(silent?0:cfg.volume/Math.max(1,playLevel),monitor.currentTime,.012);
};
let clickTimer=null,hideTimer=null;
$('film').onclick=e=>{if(e.detail>1)return;clearTimeout(clickTimer);clickTimer=setTimeout(toggle,190)};
$('film').ondblclick=()=>{clearTimeout(clickTimer);fullScreen()};
function isFull(){return Boolean(document.fullscreenElement)||$('theater').classList.contains('fallback')}
function autoHide(){
 const full=isFull();clearTimeout(hideTimer);$('theater').classList.remove('hiding');
 if(full&&playing)hideTimer=setTimeout(()=>{if(isFull()&&playing)$('theater').classList.add('hiding')},2400)
}
function fullChanged(){
 const full=isFull();
 changeIcon($('fullscreen'),full?'reduce':'expand',full?'全画面を終了':'全画面',full?'全画面を終了（F）':'全画面（F）');autoHide()
}
async function fullScreen(){
 let el=$('theater');
 if(document.fullscreenElement){await document.exitFullscreen();return}
 if(el.classList.contains('fallback'))el.classList.remove('fallback');
 else try{await el.requestFullscreen()}catch{el.classList.add('fallback')}
 fullChanged()
}
$('fullscreen').onclick=fullScreen;$('theater').onpointermove=autoHide;
document.addEventListener('fullscreenchange',fullChanged);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(playing||starting)){pause();repaint()}});
const tabs=domAll('[role=tab]');
function tabSelect(tab){
 for(const e of tabs){
  const on=tab===e;e.tabIndex=on?0:-1;e.setAttribute('aria-selected',String(on));$(e.getAttribute('aria-controls')).hidden=!on
 }
}
tabs.forEach((e,i)=>{
 e.onclick=()=>tabSelect(e);
 e.onkeydown=k=>{if(!['ArrowLeft','ArrowRight'].includes(k.key))return;
  k.stopPropagation();k.preventDefault();let target=tabs[(i+(k.key==='ArrowRight'?1:2))%3];tabSelect(target);target.focus()
 }
});
for(const k of textKeys){
 const el=$(k);
 el.addEventListener('paste',evt=>{
  const data=evt.clipboardData?.getData('text/plain')||'';
  if(data.replace(/\r\n/g,'\n').length+el.value.length-(el.selectionEnd-el.selectionStart)>el.maxLength){
   evt.preventDefault();say('この欄の上限は'+el.maxLength.toLocaleString('ja-JP')+'文字です。内容を短くしてから貼り付けてください。',5800)
  }
 });
 el.addEventListener('input',e=>{
  cfg[k]=el.value;edited(k,k==='story'&&e.inputType==='insertFromPaste'?Math.max(0,el.selectionStart-(e.data?.length||el.value.length)):el.selectionStart);
 });
 el.addEventListener('click',()=>{
  if(playing||starting||editable||!cfg[k].trim())return;
  const jump=['intro','logo'].includes(k)?m.chapters.find(c=>c.key===k):null;
  if(jump){poster=jump.key;cursor=jump.time;repaint()}
  else seek(atField(k,el.selectionStart))
 })
}
$('expandStory').onclick=()=>{
 flushEditor();pause();$('bigStory').value=cfg.story;
 $('expanded').showModal();$('bigStory').focus();let p=$('story').selectionStart;
 $('bigStory').setSelectionRange(p,p)
};
$('bigStory').oninput=()=>{
 cfg.story=$('story').value=$('bigStory').value;edited('story',$('bigStory').selectionStart)
};
$('expanded').onclose=()=>{flushEditor();$('story').setSelectionRange($('bigStory').selectionStart,$('bigStory').selectionEnd)};
for(let key in ranges){
 $(key).oninput=()=>{
  flushEditor();cfg[key]=+$(key).value;updateRange(key);
  if(key==='volume'){
   if(playing&&previewGain){
    m.cfg.volume=cfg.volume;persist();toggles();previewGain.gain.setTargetAtTime(silent?0:cfg.volume/Math.max(1,playLevel),monitor.currentTime,.021)
   }else{
    let was=playing||starting,position=liveTime();pause();rebuild(null,null,true);if(was)play(position)
   }
  }else{pause();rebuild(key)}
 }
}
for(const k of ['color','planet']){
 $(k).oninput=()=>{pause();flushEditor();cfg[k]=k==='planet'?$(k).checked:$(k).value;rebuild(k)}
}
for(const k of ['color','align','flow'])for(const el of domAll('[data-'+k+']')){
 el.onclick=()=>{pause();flushEditor();cfg[k]=el.dataset[k];rebuild(k)}
}
$('resetStyle').onclick=()=>{
 pause();flushEditor();for(let k of ['color','align','flow','speed','tilt','size','stars','planet'])cfg[k]=TEMPLATE[k];rebuild('size');say('演出を初期値に戻しました。')
};
function music(key){
 flushEditor();const was=playing||starting,t=liveTime();pause();cfg.music=key;
 if(key!=='off'&&cfg.volume===0)cfg.volume=TEMPLATE.volume;
 rebuild(null,null,true);if(was)play(t)
}
domAll('[data-music]').forEach(el=>el.onclick=()=>{
 const key=el.dataset.music;
 if(key==='file'&&(!localMusic||cfg.music==='file')){$('audioFile').click();return}
 music(key)
});
$('replaceSong').onclick=()=>$('audioFile').click();
const toDataURL=file=>new Promise((res,rej)=>{let reader=new FileReader();reader.onload=()=>res(reader.result);reader.onerror=()=>rej(reader.error);reader.readAsDataURL(file)});
async function loadMusic(name,url){
 if(typeof url!=='string'||!/^data:[^,]*;base64,/.test(url))throw Error('音声データを読み込めません。');
 const buffer=await decodeSong(url);return {buffer,url,name:String(name||'BGM').slice(0,256)}
}
$('audioFile').onchange=async()=>{
 const file=$('audioFile').files[0];$('audioFile').value='';if(!file)return;
 pause();say('音楽を読み込んでいます…',60000);
 try{
  let track=await loadMusic(file.name,await toDataURL(file));localMusic=track;music('file');
  say('音楽を変更しました。再編集用のJSONにもこの曲が入ります。',5000)
 }catch{say('音楽を読み込めませんでした。MP3、M4A、WAVなどの音声ファイルをお試しください。',6600)}
};
for(const el of domAll('[data-close]'))el.onclick=()=>el.closest('dialog').close();
$('help').onclick=()=>{flushEditor();pause();$('guide').showModal()};
function confirmEdit(title,message,yes,action){
 flushEditor();pause();
 $('confirmHeading').textContent=title;$('warning').textContent=message;
 $('accept').textContent=yes;$('accept').onclick=()=>{$('confirm').close();action()};
 $('confirm').showModal()
}
function replace(o,track=null){
 pause();editable=null;cfg=fromObject(o);localMusic=track;fill();rebuild();tabSelect($('tText'));
 $('textPane').scrollTop=0;$('story').scrollTop=0;refreshThumbs()
}
$('reset').onclick=()=>{
 confirmEdit('見本に戻しますか？','原稿・演出・音楽・書き出し設定をすべて最初の状態に戻します。残したい内容は、先に「原稿を保存」で保存してください。','見本に戻す',()=>{replace(TEMPLATE);say('見本を復元しました。')})
};
$('clearText').onclick=()=>{
 confirmEdit('原稿をクリアしますか？','冒頭から本文までの文字を消します。演出や音楽の設定は残ります。','クリア',()=>{
  for(let k of textKeys)cfg[k]='';replace(cfg,localMusic);$('intro').focus()
 })
};
function saveProject(){
 flushEditor();
 const pack={app:'Crawl Studio',version:1,settings:cfg};
 if(cfg.music==='file'&&localMusic)pack.audio={name:localMusic.name,data:localMusic.url};
 try{
  saveLink(new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),titleOf(cfg)+'.crawl.json');
  say('原稿と設定をJSONにしました。「開く」から再編集できます。')
 }catch{say('保存できませんでした。音楽を「なし」にして原稿を保存してください。',7400)}
}
$('saveProject').onclick=saveProject;$('openFile').onclick=()=>{$('projectFile').click()};
$('projectFile').onchange=async()=>{
 const file=$('projectFile').files[0];$('projectFile').value='';if(!file)return;
 flushEditor();pause();
 try{
  const contents=(await file.text()).replace(/^\uFEFF/,'');
  let txt=/\.txt$/i.test(file.name);let project,track=null;
  if(txt){
   project=fromObject({...cfg,story:contents});track=localMusic
  }else{
   let doc;try{doc=JSON.parse(contents)}catch{throw Error('このファイルは開けません。保存したJSONか、UTF-8のテキストを選んでください。')}
   if(doc?.app!=='Crawl Studio'||!doc.settings||!textKeys.every(k=>typeof doc.settings[k]==='string'))throw Error('Crawl Studio で保存したJSONを選んでください。');
   project=fromObject(doc.settings);
   if(project.music==='file'){
    try{track=await loadMusic(doc.audio?.name,doc.audio?.data)}catch{project.music='off';say('音源を復元できなかったため、音楽なしで開きます。',5800)}
   }
  }
  let apply=()=>{replace(project,track);say(txt?'本文を読み込みました。':'原稿と設定を読み込みました。')};
  if(m.empty||JSON.stringify(cfg)===JSON.stringify(TEMPLATE))apply();
  else confirmEdit(txt?'本文を置き換えますか？':'保存した原稿を開きますか？',file.name+' の内容で'+(txt?'現在の本文だけ':'原稿と演出、音楽の設定')+'を置き換えます。','開く',apply)
 }catch(e){say(e.message||'読み込みに失敗しました。',6600)}
};
let mode=null,modeRevision=0,downloadURL=null;
const useStream=()=>Boolean(mode?.kind==='mp4'&&quality(m).estimate>835000000&&window.showSaveFilePicker);
function stageExport(value){
 for(const id of ['setup','rendering','result'])$(id).hidden=id!==value;
 $('closeExport').hidden=value==='rendering';
 $('exportHeading').textContent=value==='setup'?'動画を保存':value==='rendering'?'動画を書き出しています':'書き出し完了';
}
async function syncMode(){
 const rev=++modeRevision;
 $('exportNow').disabled=true;mode=null;toggles();updateInfo();
 const {estimate,sound}=quality(m);
 $('movieName').textContent=titleOf(cfg);
 $('movieInfo').textContent='16:9　/　'+clock(m.duration,true)+'　/　'+m.frames.toLocaleString('ja-JP')+' フレーム';
 $('movieSound').textContent=sound?(cfg.music==='file'?localMusic?.name||'音楽ファイル':'♫  Beacon Letters'):'音楽なし';
 $('codecInfo').textContent='出力形式を確認中…';$('estimate').textContent='';
 $('exportHint').textContent='';$('exportHint').classList.remove('error');
 try{
  let result=await encodingMode(m);
  if(rev!==modeRevision)return;
  mode=result;let ext=mode.ext==='webm'?'WebM':'MP4';
  $('codecInfo').textContent=mode.kind==='mp4'?'MP4  ·  H.264'+(sound?' / AAC':''):ext+'  ·  リアルタイム録画';
  $('estimate').textContent='目安  '+mb(estimate);
  $('exportLabel').textContent=ext+'を書き出す';
  $('exportHint').textContent=mode.kind==='live'?'この環境では再生しながら録画します。最後までこのタブを手前に表示してください。':useStream()?'長い動画のため、先に保存先を選んでから書き出します。':'現在の再生位置にかかわらず、動画全体を保存します。';
  $('exportNow').disabled=false;
 }catch(e){
  $('codecInfo').textContent='書き出しができません';$('exportHint').textContent=e.message;$('exportHint').classList.add('error')
 }
}
for(const k of ['res','fps'])for(const el of domAll('[data-'+k+']')){
 el.onclick=()=>{
  cfg[k==='res'?'resolution':'fps']=+el.dataset[k];m=model(cfg);persist();syncMode();
 }
}
function exportPanel(){
 flushEditor();pause();if(!film||m.empty||painting)return;
 stageExport('setup');
 film.render(m,m.hero);displayThumb($('exportStill'),film.canvas);repaint();
 $('exportBox').showModal();syncMode()
}
$('showExport').onclick=exportPanel;$('format').onclick=exportPanel;
$('exportBox').addEventListener('cancel',e=>{if(painting)e.preventDefault()});
$('exportBox').onclose=()=>{
 let v=$('resultVideo');v.pause();v.removeAttribute('src');v.load();
 if(downloadURL){URL.revokeObjectURL(downloadURL);downloadURL=null}
 $('downloadAgain').removeAttribute('href');repaint()
};
$('cancelRender').onclick=()=>{
 if(renderAbort){renderAbort.abort();$('cancelRender').disabled=true;$('renderLabel').textContent='中止しています…'}
};
$('exportNow').onclick=async()=>{
 if(!mode||painting)return;
 const name=titleOf(cfg)+'_'+(cfg.resolution===2160?'4K':cfg.resolution+'p')+'_'+cfg.fps+'fps.'+mode.ext;
 let stream=null;
 if(useStream()){
  try{
   const handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'MP4',accept:{'video/mp4':['.mp4']}}]});
   stream=await handle.createWritable()
  }catch(e){
   if(e.name!=='AbortError'){$('exportHint').classList.add('error');$('exportHint').textContent='保存先を選択できません。解像度を下げるか、別の保存先を選んでください。'}
   return
  }
 }
 const begin=performance.now();painting=true;clearTimeout(thumbTimer);updateInfo();
 stageExport('rendering');displayThumb($('progressPic'),$('exportStill'));
 renderAbort=new AbortController();$('cancelRender').disabled=false;
 const progress=(value,canvas,t)=>{
  if(canvas)displayThumb($('progressPic'),canvas);
  $('progressBar').value=value;$('percent').textContent=Math.floor(100*value)+'%';
  $('renderLabel').textContent=value===0?'描画を準備中…':value>.988?'ファイルをまとめています…':clock(t)+' / '+clock(m.duration,true);
  const secs=(performance.now()-begin)/1000,remain=secs/Math.max(.001,value)*(1-value);
  $('timeLeft').textContent=mode.kind==='live'?'完了するまでこの画面を表示してください。':value>.991?'保存を準備しています。':value>.045&&secs>1.3?'残り約 '+(remain>=60?Math.floor(remain/60)+'分 ':'')+Math.ceil(remain%60)+'秒':'この画面を開いたままお待ちください。';
 };
 try{
  const out=await exportMovie(m,images,mode,stream,renderAbort.signal,progress);
  stageExport('result');
  $('resultText').textContent=(out.blob?'ダウンロードを開始しました。':'指定した場所に保存しました。')+'　'+name+'（'+mb(out.size)+'）';
  $('resultVideo').hidden=$('downloadAgain').hidden=!out.blob;
  if(out.blob){
   downloadURL=URL.createObjectURL(out.blob);
   $('resultVideo').poster=$('exportStill').toDataURL('image/png');$('resultVideo').src=downloadURL;
   $('downloadAgain').href=downloadURL;$('downloadAgain').download=name;
   $('downloadAgain').click()
  }
 }catch(e){
  stageExport('setup');
  const cancel=e.name==='AbortError';
  $('exportHint').classList.toggle('error',!cancel);
  $('exportHint').textContent=cancel?'書き出しを中止しました。原稿はそのままです。':/[ぁ-龥]/.test(e.message)?e.message:'書き出しが中断されました。解像度を下げるか、パソコンの Chrome でお試しください。';
  if(!cancel)console.error(e);
 }finally{
  painting=false;renderAbort=null;updateInfo();refreshThumbs()
 }
};
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.defaultPrevented||document.querySelector('dialog[open]'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveProject();return}
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select,[contenteditable=true]'))return;
 switch(e.code){
  case 'Space':if(e.target.matches('button:not(#play)'))return;toggle();break;
  case 'ArrowLeft':seek(liveTime()-5,playing);break;
  case 'ArrowRight':seek(liveTime()+5,playing);break;
  case 'Home':seek(0,playing);break;
  case 'KeyF':fullScreen();break;
  case 'KeyM':$('mute').click();break;
  case 'Escape':if($('theater').classList.contains('fallback'))fullScreen();else return;break;
  default:return
 }
 e.preventDefault();
});
window.addEventListener('beforeunload',e=>{
 if(editable)persist();
 if(painting){e.preventDefault();e.returnValue=''}
});
window.addEventListener('pagehide',()=>{pause();if(editable)persist()});
async function mountTypeface(){
 try{
  const face=new FontFace('Crawl JP',decode64(ASSETS.font),{weight:'100 900',style:'normal'});
  await face.load();document.fonts.add(face);await document.fonts.ready;
 }catch{say('内蔵フォントを使えないため、端末のフォントで表示します。',6800)}
 charWidths.clear()
}
async function start(){
 fill();updateInfo();if(recalled)stateLabel('前回の原稿を復元しました');
 try{
  [images]=await Promise.all([pictures(),mountTypeface()]);
  film=new Cinema($('film'),images);
  const ref=model(TEMPLATE);film.render(ref,ref.duration-1.26);displayThumb($('cover'),film.canvas,true);
  m=model(cfg);updateInfo();refreshThumbs();$('loading').hidden=true;
  if(remind)say('前回の音楽ファイルは未選択です。JSONを開くか「音楽」で選び直してください。',8000);
  $('film').addEventListener('webglcontextlost',e=>{
   e.preventDefault();pause();film=null;updateInfo();$('loading').hidden=false;$('loading').textContent='プレビューを復元しています…'
  });
  $('film').addEventListener('webglcontextrestored',()=>{film=new Cinema($('film'),images);updateInfo();refreshThumbs();$('loading').hidden=true});
 }catch(e){
  console.error(e);$('loading').textContent=/[ぁ-龥]/.test(e.message)?e.message:'プレビューを準備できません。パソコンの Chrome でHTMLを直接開いてください。';
 }
}
start();
