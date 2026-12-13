/* Small ISO BMFF writer for constant-frame-rate H.264 and stereo AAC-LC.
   Each access unit is a chunk. Offsets use 64 bits so large local exports stay seekable. */
const u8=(...v)=>new Uint8Array(v);
const u16=n=>u8(n>>>8,n);
const u32=n=>u8(n>>>24,n>>>16,n>>>8,n);
const u64=n=>pack(u32(Math.floor(n/4294967296)),u32(n));
const zeros=n=>new Uint8Array(n);
const str=s=>new TextEncoder().encode(s);
const pack=(...arrays)=>{
 const block=new Uint8Array(arrays.reduce((n,x)=>n+x.byteLength,0));let p=0;
 for(let a of arrays){block.set(a,p);p+=a.length}return block;
};
const box=(name,...data)=>pack(u32(data.reduce((sum,d)=>sum+d.byteLength,8)),str(name),...data);
const full=(name,v,flags,...d)=>box(name,u8(v,flags>>16,flags>>8,flags),...d);
const IDENTITY=pack(u32(65536),zeros(12),u32(65536),zeros(12),u32(1073741824));
const HEADER=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'));
const MDAT=length=>pack(u32(1),str('mdat'),u64(length+16));
function table(entries,accessor,wide=false){
 let b=zeros(entries.length*(wide?8:4)),v=new DataView(b.buffer);
 entries.forEach((e,i)=>{
  const x=accessor(e,i);
  if(wide){v.setUint32(8*i,Math.floor(x/4294967296));v.setUint32(8*i+4,x)}
  else v.setUint32(i*4,x);
 });
 return b;
}
function describeVideo(track){
 const cc=track.config?.colorSpace||{};
 const tr=cc.transfer==='iec61966-2-1'?13:cc.transfer==='smpte170m'?6:1;
 const mat=cc.matrix==='smpte170m'?6:cc.matrix==='bt470bg'?5:1;
 const info=box('colr',str('nclx'),u16(1),u16(tr),u16(mat),u8(cc.fullRange?128:0));
 return box('avc1',zeros(6),u16(1),zeros(16),u16(track.w),u16(track.h),
  u32(0x480000),u32(0x480000),u32(0),u16(1),zeros(32),u16(24),u16(0xffff),
  box('avcC',new Uint8Array(track.config.description)),info,box('pasp',u32(1),u32(1)));
}
function describeAudio(track){
 function descriptor(tag,...parts){
  const a=pack(...parts);return pack(u8(tag,a.byteLength),a)
 }
 const info=descriptor(5,track.config?.description?new Uint8Array(track.config.description):u8(0x11,0x90));
 const codec=descriptor(4,u8(0x40,0x15,0,0x18,0),u32(384000),u32(224000),info);
 const es=descriptor(3,u16(2),u8(0),codec,descriptor(6,u8(2)));
 return box('mp4a',zeros(6),u16(1),zeros(8),u16(2),u16(16),zeros(4),u32(RATE*65536),full('esds',0,0,es));
}
function trackBox(track,duration,offset){
 const video=track.id===1,s=track.samples;
 const step=video?RATE/track.fps:1024;
 const mediaLength=step*s.length;
 const keyframes=[],runs=[];
 let delay=track.delay||0;
 if(video)for(let i=0;i<s.length;i++){
  if(s[i].key)keyframes.push(i+1);
  const delta=(s[i].index-i)*step;
  if(delta<0)delay=Math.max(delay,-delta);
  if(runs.length&&runs.at(-1).delta===delta)runs.at(-1).n++;
  else runs.push({n:1,delta});
 }
 const tkhd=full('tkhd',1,7,zeros(16),u32(track.id),u32(0),u64(duration),zeros(12),u16(video?0:256),u16(0),IDENTITY,u32(track.w*65536),u32(track.h*65536));
 const edts=(delay||duration!==mediaLength)?box('edts',full('elst',1,0,u32(1),u64(duration),u64(delay),u32(65536))):zeros(0);
 const mdhd=full('mdhd',1,0,zeros(16),u32(RATE),u64(mediaLength),u16(0x55c4),u16(0));
 const hdlr=full('hdlr',0,0,u32(0),str(video?'vide':'soun'),zeros(12),str(video?'VideoHandler':'SoundHandler'),u8(0));
 const info=video?full('vmhd',0,1,zeros(8)):full('smhd',0,0,zeros(4));
 const dinf=box('dinf',full('dref',0,0,u32(1),full('url ',0,1)));
 const stsd=full('stsd',0,0,u32(1),video?describeVideo(track):describeAudio(track));
 const stts=full('stts',0,0,u32(1),u32(s.length),u32(step));
 let ctts=zeros(0);
 if(video&&runs.length>1){
  let a=zeros(runs.length*8),dv=new DataView(a.buffer);
  runs.forEach((r,i)=>{dv.setUint32(i*8,r.n);dv.setUint32(i*8+4,r.delta+delay)});
  ctts=full('ctts',0,0,u32(runs.length),a)
 }
 const sync=video?full('stss',0,0,u32(keyframes.length),table(keyframes,v=>v)):zeros(0);
 const stsc=full('stsc',0,0,u32(1),u32(1),u32(1),u32(1));
 const stsz=full('stsz',0,0,u32(0),u32(s.length),table(s,d=>d.size));
 const stco=full('co64',0,0,u32(s.length),table(s,d=>d.pos+offset,true));
 const stbl=box('stbl',stsd,stts,ctts,sync,stsc,stsz,stco);
 return box('trak',tkhd,edts,box('mdia',mdhd,hdlr,box('minf',info,dinf,stbl)));
}
function movie(tracks,duration,offset){
 const mvhd=full('mvhd',1,0,zeros(16),u32(RATE),u64(duration),u32(65536),u16(256),zeros(10),IDENTITY,zeros(24),u32(tracks.length+1));
 return box('moov',mvhd,...tracks.map(t=>trackBox(t,duration,offset)));
}
class MovieWriter{
 constructor(m,w,h,sink){
  this.v={id:1,w,h,fps:m.cfg.fps,samples:[]};this.a={id:2,w:0,h:0,samples:[]};
  this.model=m;this.duration=Math.round(m.duration*RATE);this.stream=sink;
  this.length=0;this.buffer=[];this.pending=0;this.pieces=[];this.writes=Promise.resolve();this.error=null;
 }
 async begin(){if(this.stream)await this.stream.write(pack(HEADER,MDAT(0)))}
 add(video,chunk,meta){
  let track=video?this.v:this.a;
  if(meta?.decoderConfig?.description&&!track.config)track.config=meta.decoderConfig;
  const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);
  const packet={pos:this.length,size:chunk.byteLength};
  if(video){
   packet.key=chunk.type==='key';packet.index=Math.round(chunk.timestamp*this.v.fps/1e6);
  }else if(!track.samples.length)this.a.first=chunk.timestamp;
  track.samples.push(packet);this.length+=chunk.byteLength;this.buffer.push(bytes);this.pending+=bytes.length;
  if(this.pending>4194304)this.flushBlock()
 }
 flushBlock(){
  if(!this.buffer.length)return;
  const blob=new Blob(this.buffer);this.buffer=[];this.pending=0;
  if(this.stream)this.writes=this.writes.then(async()=>{if(!this.error)await this.stream.write(blob)}).catch(e=>{this.error=e});
  else this.pieces.push(blob);
 }
 async finish(){
  this.flushBlock();await this.writes;if(this.error)throw this.error;
  const v=this.v,a=this.a;
  if(!v.config||!v.samples[0]?.key)throw Error('映像の圧縮に失敗しました。解像度を下げるか Chrome をお試しください。');
  if(v.samples.length!==this.model.frames||new Set(v.samples.map(x=>x.index)).size!==this.model.frames)throw Error('フレームが欠けたため書き出しを中断しました。解像度かフレームレートを下げてください。');
  const tracks=[v];
  if(a.samples.length){
   const padded=Math.ceil(this.duration/1024);
   const extra=a.samples.length-padded;
   // CoreAudio supplies three additional AAC packets for priming and drain.
   const trim=a.first<0?Math.round(-a.first*RATE/1e6):extra>=3?2112:extra>0?1024:0;
   a.delay=limit(trim,0,Math.max(0,a.samples.length*1024-this.duration));
   if(a.samples.length<padded)throw Error('音声を最後まで書き出せませんでした。');
   tracks.push(a);
  }
  const base=HEADER.byteLength+16;
  const moov=movie(tracks,this.duration,base);
  if(this.stream){
   await this.stream.write(moov);
   await this.stream.write({type:'write',position:HEADER.length,data:MDAT(this.length)});
   await this.stream.close();this.stream=null;
   return {size:base+this.length+moov.length};
  }
  const faststart=movie(tracks,this.duration,base+moov.byteLength);
  const blob=new Blob([HEADER,faststart,MDAT(this.length),...this.pieces],{type:'video/mp4'});
  this.pieces=[];
  return {blob,size:blob.size}
 }
 async abort(){
  this.buffer=[];this.pieces=[];if(this.stream){await this.writes;await this.stream.abort().catch(()=>{});this.stream=null}
 }
}
