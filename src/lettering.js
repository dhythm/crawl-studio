/* High resolution ink masters. The title alphabet has 100-unit cap height. */
const alphabet={
 A:[112,'M0 100L39 0H73L112 100H84L77 80H35L28 100Z M43 59H69L56 23Z'],
 B:[101,'M0 0H83L98 15V37L87 48L101 61V83L84 100H0Z M25 20V39H69L73 35V24L69 20Z M25 59V80H70L75 75V64L70 59Z'],
 C:[102,'M0 19L19 0H84L101 17V33H76V27L71 22H32L25 29V71L32 78H71L76 73V67H101V83L84 100H19L0 81Z'],
 D:[104,'M0 0H82L104 22V78L82 100H0Z M26 22V78H69L78 69V31L69 22Z'],
 E:[92,'M0 0H92V22H26V39H76V60H26V78H92V100H0Z'],
 F:[91,'M0 0H91V22H26V40H76V61H26V100H0Z'],
 G:[105,'M0 19L19 0H86L103 17V32H78V27L73 22H32L25 29V71L32 78H79V61H55V42H104V82L86 100H19L0 81Z'],
 H:[102,'M0 0H26V39H76V0H102V100H76V61H26V100H0Z'],
 I:[26,'M0 0H26V100H0Z'],
 J:[92,'M67 0H92V80L72 100H18L0 82V61H25V72L31 78H60L67 71Z'],
 K:[106,'M0 0H25V39H41L74 0H104L62 49L106 100H74L41 61H25V100H0Z'],
 L:[90,'M0 0H26V77H90V100H0Z'],
 M:[127,'M0 0H32L63 55L95 0H127V100H102V35L72 86H55L25 35V100H0Z'],
 N:[104,'M0 0H28L79 63V0H104V100H77L25 37V100H0Z'],
 O:[106,'M0 20L20 0H86L106 20V80L86 100H20L0 80Z M26 29V71L33 78H73L80 71V29L73 22H33Z'],
 P:[100,'M0 0H83L100 17V49L83 66H26V100H0Z M26 22V45H68L74 39V28L68 22Z'],
 Q:[110,'M0 20L20 0H86L106 20V75L96 86L110 103H81L78 100H20L0 80Z M26 29V71L33 78H59L47 63H74L80 70V29L73 22H33Z'],
 R:[104,'M0 0H82L99 17V47L83 63H74L104 100H72L45 65H26V100H0Z M26 22V44H68L73 39V27L68 22Z'],
 S:[99,'M2 17L19 0H98V22H32L27 27V35L31 39H82L99 56V83L82 100H1V78H69L74 73V65L70 61H19L2 44Z'],
 T:[104,'M0 0H104V23H65V100H39V23H0Z'],
 U:[105,'M0 0H26V71L33 78H72L79 71V0H105V80L85 100H20L0 80Z'],
 V:[112,'M0 0H28L56 74L84 0H112L73 100H39Z'],
 W:[151,'M0 0H27L42 68L63 0H88L109 68L124 0H151L124 100H95L75 39L56 100H27Z'],
 X:[108,'M0 0H31L54 32L77 0H108L70 49L108 100H77L54 67L31 100H0L38 49Z'],
 Y:[111,'M0 0H31L55 40L80 0H111L69 62V100H42V62Z'],
 Z:[100,'M0 0H99V20L38 78H100V100H0V80L61 22H0Z'],
 '0':[96,'M0 19L19 0H77L96 19V81L77 100H19L0 81Z M25 29V71L32 78H64L71 71V29L64 22H32Z'],
 '1':[61,'M0 22L30 0H56V100H30V28L0 48Z'],
 '2':[96,'M0 17L17 0H79L96 17V45L79 62H30L25 67V78H96V100H0V57L17 40H66L71 35V27L66 22H30L25 27V31H0Z'],
 '3':[96,'M0 0H79L96 17V39L85 50L96 61V83L79 100H0V78H66L71 73V65L66 60H17V40H66L71 35V27L66 22H0Z'],
 '4':[99,'M0 54L49 0H81V55H99V77H81V100H56V77H0Z M24 55H56V21Z'],
 '5':[96,'M0 0H96V22H25V38H79L96 55V83L79 100H0V78H66L71 73V65L66 60H0Z'],
 '6':[96,'M0 19L19 0H94V22H32L25 29V37H79L96 54V83L79 100H17L0 83Z M25 57V73L30 78H66L71 73V62L66 57Z'],
 '7':[96,'M0 0H96V21L46 100H16L66 22H0Z'],
 '8':[96,'M0 17L17 0H79L96 17V39L85 50L96 61V83L79 100H17L0 83V61L11 50L0 39Z M25 27V35L30 40H66L71 35V27L66 22H30Z M25 65V73L30 78H66L71 73V65L66 60H30Z'],
 '9':[96,'M96 81L77 100H2V78H64L71 71V63H17L0 46V17L17 0H79L96 17Z M71 43V27L66 22H30L25 27V38L30 43Z'],
 ' ':[41,''],'-':[52,'M0 40H52V60H0Z'],'.':[22,'M0 78H22V100H0Z'],
 ':':[22,'M0 22H22V44H0Z M0 61H22V83H0Z'],'!':[25,'M0 0H25L22 66H3Z M1 78H24V100H1Z'],
 '+':[76,'M28 15H48V42H76V62H48V89H28V62H0V42H28Z'], '/':[65,'M43 0H65L22 100H0Z']
};
function master(w,h,scale=2){
 const canvas=document.createElement('canvas');
 canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
 const ctx=canvas.getContext('2d');ctx.scale(canvas.width/w,canvas.height/h);
 return {canvas,ctx,w,h}
}
function tint(hex,mul,add=0,a=1){
 const c=hex.slice(1).match(/../g).map(x=>Math.round(limit(parseInt(x,16)*mul+add,0,255)));
 return 'rgba('+c.join(',')+','+a+')';
}
function advance(ctx,s,font,tracking=0){
 ctx.font=font;
 const cs=letters(s),ws=cs.map(c=>ctx.measureText(c).width);
 return {cs,ws,w:ws.reduce((a,b)=>a+b,0)+Math.max(0,cs.length-1)*tracking}
}
function bodyLayer(row,color){
 const f=row.fontSize, pad=44, h=f*1.65, w=row.width+pad*2;
 let layer=master(w,h,2.1),c=layer.ctx;
 const body=row.type==='body',chapter=row.type==='chapter';
 const font=JP(f,body?835:900);
 c.textAlign='left';c.textBaseline='alphabetic';c.lineJoin='round';
 const {cs,ws,w:total}=advance(c,row.text,font);
 if(body)ws.forEach((v,i)=>{ws[i]=v*bodyAdvance(cs[i],i===cs.length-1)});
 const typographicWidth=ws.reduce((v,x)=>v+x,0);
 let tracking=body?.026*f:chapter?.17*f:.092*f;
 const intervals=Math.max(0,cs.length-1);
 let gaps=cs.map((s,i)=>i===cs.length-1?0:((latin.test(s)&&latin.test(cs[i+1]))?0:1));
 let gapCount=gaps.reduce((s,v)=>s+v,0);
 const allowable=Math.max(0,row.width-typographicWidth);
 tracking=Math.min(tracking,allowable/Math.max(1,intervals));
 let extra=row.wide&&gapCount?(allowable-tracking*intervals)/gapCount:0;
 extra=Math.min(extra,f*(cs.some(s=>/\s/.test(s))?.36:.17));
 const drawn=typographicWidth+intervals*tracking+gapCount*extra;
 // Slight horizontal compression keeps the font height and line spacing constant.
 const squeeze=Math.min(1,row.width/Math.max(1,drawn));
 c.translate(row.align==='center'?(w-drawn*squeeze)*.5:pad,0);
 c.scale(squeeze,1);
 let x=0;
 let met=c.measureText('国星');
 const baseline=h/2+(met.actualBoundingBoxAscent-met.actualBoundingBoxDescent)/2;
 const gradient=c.createLinearGradient(0,h*.14,0,h*.86);
 gradient.addColorStop(0,tint(color,1.025,4));gradient.addColorStop(.55,color);gradient.addColorStop(1,tint(color,.975,-1));
 c.fillStyle=gradient;c.strokeStyle=tint(color,.97);c.lineWidth=f*(body?.012:.009);
 const coords=cs.map((_,i)=>{let a=x;x+=ws[i]+tracking+extra*gaps[i];return a});
 c.shadowColor=tint(color,1,0,.26);c.shadowBlur=15;
 cs.forEach((s,i)=>c.fillText(s,coords[i],baseline));
 c.shadowBlur=0;
 cs.forEach((s,i)=>{c.strokeText(s,coords[i],baseline);c.fillText(s,coords[i],baseline)});
 return layer;
}
function introLayer(lines){
 const scale=Math.min(1,690/(Math.max(1,lines.length)*98));
 const f=72*scale,dy=97*scale,tracking=f*.018;
 const layer=master(1776,dy*lines.length+84),c=layer.ctx;
 const font=JP(f,580);c.textBaseline='alphabetic';
 c.fillStyle='#3983e6';c.shadowColor='#135ad8a6';c.shadowBlur=15;
 const rows=lines.map(line=>advance(c,line,font,tracking));
 const column=Math.max(...rows.map(({w},i)=>w-(/[。、]$/.test(lines[i])?f*.44:0)));
 const fit=Math.min(1,1570/column);
 c.translate(layer.w/2,layer.h/2);c.scale(fit,fit);c.translate(-layer.w/2,-layer.h/2);
 const left=(layer.w-column)*.5;
 for(let i=0;i<rows.length;i++){
  const {cs,ws}=rows[i];
  let x=left;
  let m=c.measureText('星');
  let y=layer.h/2+(i-(lines.length-1)*.5)*dy+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
  for(let j=0;j<cs.length;j++){c.fillText(cs[j],x,y);x+=ws[j]+tracking}
 }
 return layer;
}
function titleLayer(lines,color){
 const layer=master(1890,1000,2.12),c=layer.ctx;
 const list=lines.map(s=>{
  const custom=/^[A-Z0-9 .:!+\/-]+$/.test(s)&&/[A-Z0-9]/.test(s);
  if(custom){
   let p=new Path2D(),x=0,last='';
   for(const v of s){
    if(['AV','VA','TA','AY','WA','YA','AT','LT'].includes(last+v))x-=20;
    const [w,d]=alphabet[v];p.addPath(new Path2D(d),new DOMMatrix().translate(x,0));
    x+=w+9;last=v;
   }
   return {p,w:x-9,h:100};
  }
  const cjk=/[ぁ-ヿ㐀-鿿々ー]/u.test(s);
  const font=cjk?JP(130,705):JP(130,900);
  const spacing=cjk?6:3;
  const a=advance(c,s,font,spacing);
  const m=c.measureText(s);
  return {font,...a,cjk,spacing,h:Math.max(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent,116),ascent:m.actualBoundingBoxAscent}
 });
 const maxW=Math.max(1,...list.map(x=>x.w));
 const totalH=list.reduce((a,b)=>a+b.h+28,0)-28;
 const scale=Math.min(1740/maxW,610/totalH,3.45);
 let y=(layer.h-totalH*scale-81)/2;
 c.lineJoin='round';
 for(const line of list){
  c.save();c.translate((layer.w-line.w*scale)/2,y);
  c.scale(scale,scale);
  const ink=c.createLinearGradient(0,0,0,line.h);
  ink.addColorStop(0,tint(color,1.05,28));ink.addColorStop(.3,tint(color,1,3));
  ink.addColorStop(.76,tint(color,.93,-3));ink.addColorStop(1,tint(color,1.025,12));
  c.strokeStyle=ink;c.fillStyle='#040409';c.lineWidth=line.p?4.85:(line.cjk?5.4:6.95);
  c.shadowColor=tint(color,1,0,.57);c.shadowBlur=22;
  if(line.p){
   c.fill(line.p,'evenodd');c.stroke(line.p);c.shadowBlur=0;c.stroke(line.p)
  }else{
   c.font=line.font;let x=0;
   for(let i=0;i<line.cs.length;i++){let v=line.cs[i];c.strokeText(v,x,line.ascent);x+=line.ws[i]+line.spacing}
   c.shadowBlur=0;x=0;
   for(let i=0;i<line.cs.length;i++){let v=line.cs[i];c.fillText(v,x,line.ascent);x+=line.ws[i]+line.spacing}
  }
  c.restore();y+=(line.h+28)*scale;
 }
 // A four-point beacon and split tapered rules are carried through the opening and the final sunrise.
 c.save();c.translate(layer.w*.5,y-28*scale+66);
 c.fillStyle=tint(color,1.05,26);c.shadowColor=tint(color,1,0,.45);c.shadowBlur=26;
 let d=Math.min(maxW*scale*.38,576);
 c.beginPath();c.moveTo(0,-36);c.lineTo(7,-7);c.lineTo(44,0);c.lineTo(7,7);c.lineTo(0,36);c.lineTo(-7,7);c.lineTo(-44,0);c.lineTo(-7,-7);c.closePath();c.fill();
 for(let i of [-1,1]){
  c.beginPath();c.moveTo(i*54,-2.8);c.lineTo(i*d,0);c.lineTo(i*54,2.8);c.closePath();c.fill()
 }
 c.restore();return layer;
}
