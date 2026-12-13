const tick=ms=>new Promise(r=>setTimeout(r,ms));
const makeAbort=()=>new DOMException('書き出しを中止しました。','AbortError');
const guard=signal=>{if(signal?.aborted)throw makeAbort()};
function quality(m){
 const h=m.cfg.resolution,w=h/9*16,fps=m.cfg.fps;
 let bitrate=Math.round(({720:7800000,1080:15900000,2160:47800000})[h]*(fps===60?1.49:fps===24?.92:1));
 const sound=m.cfg.music!=='off'&&m.cfg.volume>0;
 const estimate=Math.round((bitrate+(sound?224000:0))*m.duration/8);
 const codecs=h===2160?(fps===60?['640034','4d4034']:['640033','4d4033']):h===1080&&fps===60?['64002a','4d402a','42002a']:['640028','4d4028','420028'];
 return {w,h,fps,bitrate,sound,estimate,codecs};
}
async function encodingMode(m){
 const {w,h,fps,bitrate,sound,codecs}=quality(m);
 let video=null,audio=null;
 if(window.VideoEncoder&&window.VideoFrame){
  for(const c of codecs){
   let cfg={codec:'avc1.'+c,width:w,height:h,framerate:fps,bitrate,latencyMode:'quality',avc:{format:'avc'}};
   try{if((await VideoEncoder.isConfigSupported(cfg)).supported){video=cfg;break}}catch{}
  }
 }
 if(sound&&window.AudioEncoder&&window.AudioData){
  const cfg={codec:'mp4a.40.2',numberOfChannels:2,sampleRate:RATE,bitrate:224000};
  try{if((await AudioEncoder.isConfigSupported(cfg)).supported)audio=cfg}catch{}
 }
 if(video&&(!sound||audio))return {kind:'mp4',video,audio,ext:'mp4'};
 if(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream){
  for(let [ext,codec] of [['mp4','avc1.64002a'],['mp4','avc1.420028'],['mp4',''],['webm','vp9'],['webm','vp8']]){
   const mime='video/'+ext+(codec?';codecs='+codec+(sound?(ext==='mp4'?',mp4a.40.2':',opus'):''):'');
   if(MediaRecorder.isTypeSupported(mime))return {kind:'live',mime,ext};
  }
 }
 throw Error('このブラウザでは動画を保存できません。パソコンの Chrome で開いてください。');
}
function dequeue(enc){
 return new Promise(resolve=>{
  const done=()=>{clearTimeout(timer);enc.removeEventListener('dequeue',done);resolve()};
  let timer=setTimeout(done,38);enc.addEventListener('dequeue',done,{once:true})
 });
}
async function exportMovie(m,images,mode,sink,signal,progress){
 const {w,h,fps}=quality(m);
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 let cinema=null,video=null,audio=null;
 const writer=new MovieWriter(m,w,h,sink);
 let failure=null;
 const error=e=>{failure=e};
 const check=()=>{guard(signal);if(failure)throw failure;if(writer.error)throw writer.error};
 try{
  progress(0);
  const song=await soundtrack(m);check();
  cinema=new Cinema(canvas,images);
  if(mode.kind==='live')return await realTime(cinema,m,song,mode,signal,progress);
  await writer.begin();check();
  video=new VideoEncoder({output:(c,d)=>{try{writer.add(true,c,d)}catch(e){error(e)}},error});
  video.configure(mode.video);
  let samples=0,mixBlock;
  if(mode.audio&&song){
   audio=new AudioEncoder({output:(c,d)=>{try{writer.add(false,c,d)}catch(e){error(e)}},error});
   audio.configure(mode.audio);mixBlock=mixer(m,song)
  }
  const nf=m.frames,totalSamples=Math.round(m.duration*RATE),keyEvery=fps*2;
  let last=performance.now()-301;
  for(let i=0;i<nf;i++){
   check();
   while(video.encodeQueueSize>(h>1080?4:8)){await dequeue(video);check()}
   if(i%64===0)await writer.writes;
   const ts=Math.round(i*1e6/fps),t=i/fps;
   cinema.render(m,t);
   const frame=new VideoFrame(canvas,{timestamp:ts,duration:Math.round((i+1)*1e6/fps)-ts,alpha:'discard'});
   try{video.encode(frame,{keyFrame:i%keyEvery===0||i===Math.round(m.lead*fps)})}finally{frame.close()}
   if(audio){
    const to=Math.min(totalSamples,(i+1)*RATE/fps);
    while(samples<to){
     while(audio.encodeQueueSize>14){await dequeue(audio);check()}
     const count=1024;let raw=mixBlock(samples,count);
     const block=new AudioData({format:'f32-planar',numberOfChannels:2,sampleRate:RATE,numberOfFrames:count,timestamp:Math.round(samples*1e6/RATE),data:raw,transfer:[raw.buffer]});
     try{audio.encode(block)}finally{block.close()}
     samples+=count
    }
   }
   if(performance.now()-last>160||i===nf-1){
    progress((i+1)/nf*.983,canvas,t);last=performance.now();
    await tick(0)
   }
  }
  await Promise.all([video.flush(),audio?.flush()]);check();
  if(audio&&!writer.a.samples.length)throw Error('音声のエンコードに失敗しました。');
  progress(.991,canvas,m.duration);
  const result=await writer.finish();progress(1);return result;
 }catch(e){
  await writer.abort().catch(()=>{});throw failure||e;
 }finally{
  for(const enc of [video,audio])if(enc&&enc.state!=='closed')enc.close();
  if(cinema){cinema.dispose();cinema.gl.getExtension('WEBGL_lose_context')?.loseContext()}
  canvas.width=canvas.height=1;
 }
}
// Compatibility path on computers without H.264 or AAC WebCodecs.
async function realTime(cinema,m,b,mode,signal,progress){
 const {fps,bitrate}=quality(m);
 const canvas=cinema.canvas;
 const stream=canvas.captureStream(fps),parts=[];
 let stopMusic=null,ctx=null,rec;
 try{
  if(b){
   ctx=new AudioContext({sampleRate:RATE});await ctx.resume();
   const destination=ctx.createMediaStreamDestination();
   stream.addTrack(destination.stream.getAudioTracks()[0]);
   stopMusic=scheduleMusic(ctx,destination,ctx.currentTime+.08,0,m,b);
  }
  rec=new MediaRecorder(stream,{mimeType:mode.mime,videoBitsPerSecond:bitrate,audioBitsPerSecond:224000});
  let problem;
  rec.ondataavailable=e=>{if(e.data?.size)parts.push(e.data)};
  rec.onerror=e=>{problem=e.error||Error('録画に失敗しました。')};
  const finish=new Promise(r=>rec.onstop=r);
  rec.start(1000);
  let start=performance.now()+(b?80:0),frame=-1,next=0;
  for(;;){
   guard(signal);if(problem)throw problem;
   let t=(performance.now()-start)/1000;
   if(document.hidden)throw Error('録画中はこのタブを手前に表示してください。');
   const n=Math.max(0,Math.floor(t*fps));
   if(n!==frame){cinema.render(m,n/fps);frame=n}
   if(t>=next){progress(limit(t/m.duration),canvas,t);next=t+.18}
   if(t>=m.duration)break;
   await tick(Math.max(1,Math.min(16,((frame+1)/fps-t)*1000-.5)));
  }
  rec.stop();await finish;if(problem)throw problem;
  const blob=new Blob(parts,{type:'video/'+mode.ext});
  if(!blob.size)throw Error('録画できませんでした。');
  return {blob,size:blob.size};
 }finally{
  if(rec&&rec.state!=='inactive')try{rec.stop()}catch{}
  stopMusic?.();stream.getTracks().forEach(t=>t.stop());if(ctx)await ctx.close().catch(()=>{})
 }
}
