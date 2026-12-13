const RATE=48000;
const decode64=s=>{
 let part=s.substring(s.indexOf(',')+1);
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(part).buffer;
 let raw=atob(part),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes.buffer;
};
async function decodeSong(url){
 const c=new OfflineAudioContext(2,1,RATE);
 let b=await c.decodeAudioData(decode64(url));
 if(b.length<RATE*.18)throw Error('音源が短すぎます。');
 if(b.numberOfChannels>2){
  const ctx=new OfflineAudioContext(2,b.length,RATE),node=ctx.createBufferSource();
  node.buffer=b;node.connect(ctx.destination);node.start();b=await ctx.startRendering()
 }
 return b;
}
let originalMusic=null,localMusic=null,monitor=null;
async function soundtrack(m){
 if(m.cfg.music==='off'||m.cfg.volume<=0)return null;
 if(m.cfg.music==='file'){
  if(!localMusic?.buffer)throw Error('「演出」で音楽ファイルを選び直してください。');
  return localMusic.buffer;
 }
 if(!originalMusic)originalMusic=decodeSong(ASSETS.music).catch(()=>{originalMusic=null;throw Error('内蔵曲を読み込めません。Chrome で開くか、音楽を「なし」にしてください。')});
 return originalMusic;
}
function cueList(m,b){
 let cues=[];
 if(!b)return cues;
 const end=m.duration,gain=m.cfg.volume/100;
 function add(t,start,length,fade,tail,level=1){
  length=Math.min(b.duration-start,end-t,length);
  if(length<=0||t+length<=0)return;
  fade=Math.min(fade,length*.5);tail=Math.min(tail,length-fade);
  cues.push({t,start,length,fade,tail,level:gain*level});
 }
 if(m.cfg.music==='file'){
  let overlap=Math.min(.28,b.duration*.045);
  for(let t=0;t<end;t+=b.duration-overlap){
   let last=t+b.duration>=end;
   add(t,0,Math.min(end-t,b.duration),t===0?.07:overlap,last?1.25:overlap);
   if(last)break;
  }
  return cues;
 }
 if(m.lead){
  let until=Math.min(end,m.lead+.66);
  for(let t=0;t<until;t+=10){
   let last=t+12.4>=until;
   add(t,0,Math.min(12.4,until-t),t===0?.055:2.4,last?1.05:2.4,.90);
   if(last)break;
  }
 }
 let finale=end-m.lead>13.7&&m.cfg.planet;
 let stop=finale?end-6.69:end;
 let arrival=m.lead-.212;
 for(let i=0;arrival<stop;i++){
  const from=i===0?14:22;
  const max=(i===0?48:40);
  const last=arrival+max+.88>=stop;
  let duration=last?stop-arrival:max+.90;
  add(arrival,from,duration,i===0?.096:.24,last?(finale?1.53:1.82):.84,.957);
  if(last)break;
  arrival+=max;
 }
 if(finale)add(end-8.42,66,8.42,1.33,.99,.96);
 return cues;
}
function amplitude(c,local){
 if(local<0||local>=c.length)return 0;
 return c.level*Math.min(1,local/Math.max(1e-7,c.fade),(c.length-local)/Math.max(1e-7,c.tail));
}
function scheduleMusic(ctx,destination,when,from,m,b){
 const sources=[];
 for(let cue of cueList(m,b)){
  let delta=Math.max(0,from-cue.t);
  if(cue.length<=delta)continue;
  let start=when+Math.max(0,cue.t-from);
  let left=cue.length-delta;
  let voice=ctx.createBufferSource(),vol=ctx.createGain();
  voice.buffer=b;voice.connect(vol);vol.connect(destination);
  vol.gain.setValueAtTime(amplitude(cue,delta),start);
  for(let t of [cue.fade,cue.length-cue.tail,cue.length]){
   if(t>delta)vol.gain.linearRampToValueAtTime(amplitude(cue,t),start+t-delta);
  }
  voice.start(start,cue.start+delta,left);sources.push(voice);
 }
 return ()=>{for(let v of sources){try{v.stop();v.disconnect()}catch{}}}
}
// Identical source offsets and envelopes for offline encoding. Memory is bounded even on long scripts.
function mixer(m,b){
 const cues=cueList(m,b);
 const a=b.getChannelData(0),r=b.getChannelData(Math.min(1,b.numberOfChannels-1));
 return (start,n)=>{
  const mix=new Float32Array(2*n);
  for(let cue of cues){
   let t0=Math.round(cue.t*RATE),p=Math.round(cue.start*RATE);
   const i0=Math.max(0,t0-start),i1=Math.min(n,Math.round((cue.t+cue.length)*RATE)-start,t0-start+a.length-p);
   for(let i=i0;i<i1;i++){
    let u=i+start-t0,g=amplitude(cue,u/RATE),offset=p+u;
    mix[i]+=a[offset]*g;mix[n+i]+=r[offset]*g;
   }
  }
  for(let i=0;i<2*n;i++)mix[i]=limit(mix[i],-.988,.988);
  return mix;
 };
}
