'use strict';
const $ = id => document.getElementById(id);
const limit=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), mix=(a,b,r)=>a+(b-a)*r;
const smooth=(lo,hi,v)=>{let t=limit((v-lo)/(hi-lo));return t*t*(3-2*t)};
const FAMILIES='"Crawl JP","Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic","Meiryo",sans-serif';
const JP=(size,weight=700)=>weight+' '+size+'px '+FAMILIES;
const TEMPLATE = Object.freeze({
 intro:'百年前に消えた艦隊から、\n一通の手紙が届いた。',
 logo:'ASTRAVIA', episode:'第一章', title:'星を渡る手紙',
 story:'銀河の辺境で、七つの星が孤立した。\n評議会が敷いた封鎖線を越えた船は、\n一隻も故郷へ帰ることはなかった。\n\n今、封鎖線に挑むのは小さな郵便船。\n若き船長リオが頼りにしていたのは、\n古い手紙に記された座標だけだった。\n\n船が星図にない宙域に入った途端、\n闇の中で十万隻の艦が灯をともし、\n船内にどこか懐かしい声が響いた。\n\n「お帰りなさい、提督」',
 speed:1, size:100, tilt:60, color:'#ffd344', align:'justify',
 stars:100, planet:true, music:'score', volume:78, resolution:1080, fps:60
});
const textKeys=['intro','logo','episode','title','story'];
const lengths={intro:190,logo:56,episode:48,title:76,story:6000};
function fromObject(input){
 let d={...TEMPLATE};for(let k of Object.keys(d)){
  const v=input[k];if(typeof v===typeof d[k]){
   if(textKeys.includes(k)){
    const str=v.replace(/\r\n?/g,'\n');
    if(str.length>lengths[k])throw Error('原稿が入力欄の上限を超えています。');
    d[k]=['episode','title'].includes(k)?str.replace(/\n/g,' '):str;
   }else if(typeof v==='number'){if(Number.isFinite(v))d[k]=v}
   else d[k]=v;
  }
 }
 d.size=limit(d.size,76,125);d.speed=limit(d.speed,.5,2);d.tilt=limit(d.tilt,42,72);d.stars=limit(d.stars,30,155);d.volume=limit(d.volume,0,100);
 if(![720,1080,2160].includes(d.resolution))d.resolution=1080;
 if(![24,30,60].includes(d.fps))d.fps=60;
 if(!['left','center','justify'].includes(d.align))d.align='justify';
 if(!/^#[0-9a-f]{6}$/i.test(d.color))d.color=TEMPLATE.color;
 if(!['off','score','file'].includes(d.music))d.music='score';
 return d
}
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'grapheme'}):null;
const letters=s=>segmenter?Array.from(segmenter.segment(s),g=>g.segment):Array.from(s);
const measureC=document.createElement('canvas').getContext('2d');
const wordSegmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'word'}):null;
const charWidths=new Map();
function unitWidth(c){
 if(!charWidths.has(c)){measureC.font=JP(100,835);charWidths.set(c,measureC.measureText(c).width/100)}
 return charWidths.get(c)
}
function em(s){return letters(s).reduce((a,c)=>a+unitWidth(c),0)}
const closing=/^[）、。。，．？！：；‥…！？.,!?:;」】』］〉》〕〙｝ー々〜～ッャュョァィゥェォっゃゅょぁぃぅぇぉヮゎ)\]}’”%％]/u;
const opening=/^[（「『【〔［｛〈《〖(\[{‘“]/u;
const latin=/^[a-zA-Z0-9_À-ž'’]/u;
const dots=/^[…‥―—]/u;
function balance(str,max){
 const cs=letters(str.trim()),n=cs.length;
 if(!n)return [];
 let sums=[0];for(const c of cs)sums.push(sums[sums.length-1]+unitWidth(c));
 if(sums[n]<=max+.02)return [cs.join('')];
 // Minimise ragged edges, keep paired marks, use forced word breaks only for very long words.
 const bounds=new Set();let offsets=[0];
 if(wordSegmenter){
  for(let w of wordSegmenter.segment(str.trim()))bounds.add(w.index);
  for(let c of cs)offsets.push(offsets[offsets.length-1]+c.length);
 }
 let costs=new Float64Array(n+1);costs.fill(Infinity);costs[n]=0;
 let next=new Int32Array(n);
 for(let i=n-1;i>=0;i--){
  for(let j=i+1;j<=n;j++){
   let width=sums[j]-sums[i];
   if(width>max+.02 && j-i>1)break;
   let c=cs[j-1],d=cs[j]||'',last=j===n;
   let penalty=0;
   if(!last){
    if(opening.test(c)||closing.test(d))penalty+=8000;
    if(latin.test(c)&&latin.test(d))penalty+=190;
    else if(wordSegmenter&&!bounds.has(offsets[j]))penalty+=23;
    if(/^[ァ-ヿー]$/u.test(c)&&/^[ァ-ヿー]$/u.test(d))penalty+=22;
    if(dots.test(c)&&dots.test(d))penalty+=800;
    if(/^[。！？、.,!?:：）」』 ]$/u.test(c))penalty-=5;
    if(/^[をがはとにへでものなてしだ]$/u.test(d))penalty+=4;
    if(/^\s$/u.test(d))penalty+=45;
   }
   const cost=costs[j]+Math.pow(max-width,2)*(last?.62:1)+penalty+16;
   if(cost<costs[i]){costs[i]=cost;next[i]=j}
  }
 }
 let lines=[];
 for(let i=0;i<n;){let j=next[i]||i+1;let s=cs.slice(i,j).join('').trim();if(s)lines.push(s);i=j}
 return lines
}
function model(input){
 const cfg=fromObject(input),intro=cfg.intro.trim(),logo=cfg.logo.trim();
 const lead=intro?Math.max(5,1.7+em(intro.replace(/\n/g,''))*.154,intro.split('\n').filter(s=>s.trim()).length*1.1):0;
 const introLines=intro?intro.split('\n').flatMap(line=>balance(line,23)):[];
 const logoLines=logo?logo.split('\n').flatMap(line=>balance(line,/^[A-Z0-9 .:!+\/-]+$/.test(line)?10.8:14)):[];
 const ident=logo?Math.max(5.4,logoLines.length*1.75):0;
 const cStart=lead+ident;
 const width=1560, size=86*cfg.size/100;
 const pitch=(cfg.tilt-60)/18;
 const horizon=-101+pitch*187, k=.178+pitch*.024;
 const scaleFont=size/88, travel=.495*cfg.speed/scaleFont;
 const lines=[];
 let index=0;
 const add=(text,type,offset,s0,justify=false,align='center')=>{
  const widthLimit=type==='body'?width:1510;
  const fontSize=Math.min(s0,widthLimit/Math.max(1,em(text)+.05));
  const span=em(text)*fontSize;
  const wide=justify&&span>widthLimit*.68&&!/^[「『“]/.test(text);
  const row={text,type,index,scale:fontSize/88,fontSize,width:widthLimit,span,wide,align,offset};
  lines.push(row);index+=row.scale*(type==='heading'?1.12:type==='chapter'?1.34:1);
 };
 if(cfg.episode.trim()){
  for(const s of balance(cfg.episode.trim(),15))add(s,'chapter',-1,84);
 }
 if(cfg.title.trim()){
  for(const s of balance(cfg.title.trim(),12))add(s,'heading',-1,142);
  index+=.20;
 }else if(lines.length)index+=.46;
 let firstBody=index,bodyLines=0,offset=cfg.story.search(/\S/);
 for(let line of cfg.story.trim().split('\n')){
  if(!line.trim()){if(bodyLines)index+=.63*scaleFont;offset+=line.length+1;continue}
  const group=balance(line,width/size);
  let start=0;
  group.forEach((s,i)=>{
   const at=line.indexOf(s,start);
   const standalone=/^[「『“].+[」』”]$/u.test(s);
   const aligned=cfg.align==='justify'?((standalone||em(s)*size<=width*.68)?'center':'left'):cfg.align;
   add(s,'body',offset+Math.max(0,at),size,cfg.align==='justify'&&!standalone&&
    (i<group.length-1||em(s)*size>width*.69),aligned);
   bodyLines++;start=at+s.length;
  });
  offset+=line.length+1;
 }
 const minIndex=lines.length?lines[0].scale*.45:0;
 const lastIndex=lines.at(-1)?.index||0;
 const tail=2.6;
 const accelerate=u=>u+.48*Math.max(0,u-tail)**2;
 const inverse=z=>z<tail?z:tail+(Math.sqrt(1+1.92*(z-tail))-1)/.96;
 const frameZ=t=>{const u=(t-cStart)*travel-minIndex;return lastIndex+accelerate(u-lastIndex)};
 const atZ=z=>cStart+(minIndex+lastIndex+inverse(z-lastIndex))/travel;
 const fadeStart=368+pitch*102,fadeEnd=219+pitch*103;
 const exitZ=((1080-horizon)/(fadeEnd-horizon)-1)/k;
 const exitTime=lines.length?atZ(lastIndex+exitZ):lead+ident+Number(Boolean(logo))*.72;
 const endStart=Math.max(0,exitTime-(lines.length?Math.min(2.05,1.06/cfg.speed):0));
 const padded=endStart+(cfg.planet?6.7:Math.max(2.9,exitTime-endStart+1.2));
 const frames=Math.ceil(padded*cfg.fps-1e-7);
 const duration=frames/cfg.fps;
 const hero=bodyLines?atZ(Math.min(lastIndex+Math.max(1.3,3.89-.55*lastIndex),firstBody+6.34*scaleFont)):lines.length?atZ(lastIndex+2):logo?lead+1.02:lead*.5;
 const chapters=[];
 if(intro)chapters.push({label:'導入',time:0,shot:Math.min(2.35,lead/2),key:'intro'});
 if(logo)chapters.push({label:'タイトル',time:lead,shot:lead+.98,key:'logo'});
 if(lines.length)chapters.push({label:'本文',time:cStart,shot:hero,key:'story'});
 chapters.push({label:cfg.planet?'惑星':'余韻',time:endStart,shot:duration-(cfg.planet?1.48:1.45),key:'end'});
 const empty=!textKeys.some(k=>cfg[k].trim());
 return {cfg,introLines,logoLines,lead,ident,lines,bodyLines,width,size,horizon,k,travel,hero,minIndex,frameZ,atZ,fadeStart,fadeEnd,exitTime,endStart,cStart,duration,frames,chapters,empty}
}
