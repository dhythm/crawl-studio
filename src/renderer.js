const linkShader=(gl,vs,fs)=>{
 const program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 let loc={program};
 for(let n=0;n<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);n++){
  let name=gl.getActiveUniform(program,n).name;
  loc[name]=gl.getUniformLocation(program,name);
 }
 return loc;
};
async function pictures(){
 const load=async url=>{let im=new Image();im.src=url;await im.decode();return im};
 return Promise.all([load(ASSETS.sky),load(ASSETS.planet)]);
}
class Cinema{
 constructor(canvas,img){
  this.canvas=canvas;
  const gl=canvas.getContext('webgl2',{alpha:false,stencil:false,antialias:false,depth:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 が使えません。パソコンの Chrome でグラフィック アクセラレーションを有効にしてください。');
  this.gl=gl;
  this.cache=new Map();this.bytes=0;
  this.sky=linkShader(gl,flatVertex,spaceFragment);
  this.letters=linkShader(gl,planeVertex,planeFragment);
  this.ext=gl.getExtension('EXT_texture_filter_anisotropic');
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  gl.activeTexture(gl.TEXTURE0);this.stars=this.texture(img[0]);
  gl.activeTexture(gl.TEXTURE1);this.planet=this.texture(img[1],false,true);
  gl.activeTexture(gl.TEXTURE2);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(this.sky.program);gl.uniform1i(this.sky.stars,0);gl.uniform1i(this.sky.planetTex,1);
  gl.useProgram(this.letters.program);gl.uniform1i(this.letters.ink,2);
  this.resize(canvas.width,canvas.height);
 }
 resize(w,h){
  if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
  this.gl.viewport(0,0,w,h)
 }
 texture(pic,letter=false,repeat=false){
  const gl=this.gl,tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,repeat?gl.MIRRORED_REPEAT:gl.CLAMP_TO_EDGE);
  if(this.ext&&letter)gl.texParameterf(gl.TEXTURE_2D,this.ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(this.ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  if(letter)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,pic);
  gl.generateMipmap(gl.TEXTURE_2D);return tex;
 }
 get(key,fn){
  let c=this.cache.get(key);
  if(c)this.cache.delete(key);
  else{
   const layer=fn();c={tex:this.texture(layer.canvas,true),w:layer.w,h:layer.h,bytes:layer.canvas.width*layer.canvas.height*5.34};
   this.bytes+=c.bytes;
   layer.canvas.width=layer.canvas.height=1;
   while(this.cache.size>0&&this.bytes>186000000){
    let s=this.cache.keys().next().value,obj=this.cache.get(s);
    this.gl.deleteTexture(obj.tex);this.bytes-=obj.bytes;this.cache.delete(s);
   }
  }
  this.cache.set(key,c);return c
 }
 render(m,t){
  const gl=this.gl,a=this.sky,b=this.letters,o=m.cfg;
  if(gl.isContextLost())throw Error('描画が中断されました。原稿を保存してからページを開き直してください。');
  t=limit(t,0,m.duration);
  const alpha=smooth(0,.76,t+(m.lead?0:.74))*(1-smooth(m.duration-1.04,m.duration-.035,t));
  const opening=m.lead?1-smooth(m.lead-.46,m.lead+.06,t):0;
  const tau=t-m.lead;
  const punch=m.ident?Math.exp(-Math.abs(tau)*6.5)*smooth(-.19,.01,tau):0;
  const elapsed=Math.max(0,t-m.endStart);
  const pan=o.planet?smooth(0,5.24,elapsed):0;
  const opacity=smooth(.37,1.23,t)*(1-smooth(m.lead-1.32,m.lead-.42,t));
  const beacon=opacity*(.81+.19*Math.cos(t*2.4));
  const top=Math.max(-398,-Math.max(106,Math.min(362,m.introLines.length*48+62)));
  gl.disable(gl.BLEND);gl.useProgram(a.program);
  gl.uniform1f(a.t,t);gl.uniform1f(a.brightness,o.stars/100);gl.uniform1f(a.alpha,alpha);
  gl.uniform1f(a.opening,opening);gl.uniform1f(a.punch,punch);gl.uniform1f(a.pan,pan);
  gl.uniform1f(a.hasPlanet,o.planet?1:0);gl.uniform1f(a.elapsed,elapsed);gl.uniform1f(a.beacon,beacon);gl.uniform1f(a.lead,top);
  gl.drawArrays(gl.TRIANGLES,0,3);
  if(alpha<=0)return;
  gl.enable(gl.BLEND);gl.useProgram(b.program);gl.uniform1f(b.height,this.canvas.height);
  const draw=(layer,x,y,w,h,opacity,z=null,flash=1)=>{
   gl.bindTexture(gl.TEXTURE_2D,layer.tex);
   gl.uniform4f(b.quad,x,y,w,h);gl.uniform4f(b.perspective,z!==null?1:0,m.horizon,z||0,m.k);
   gl.uniform4f(b.shade,opacity*alpha,z===null?0:m.fadeStart,m.fadeEnd,flash);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  };
  if(m.lead&&opacity>.0001){
   const pic=this.get('i'+JSON.stringify(m.introLines),()=>introLayer(m.introLines));
   const k=.978+.029*limit(t/m.lead);
   draw(pic,960,548,pic.w*k,pic.h*k,opacity);
  }
  if(m.ident&&tau>=0&&tau<m.ident+1.19){
   const pic=this.get('l'+o.color+JSON.stringify(m.logoLines),()=>titleLayer(m.logoLines,o.color));
   const u=tau/Math.max(1,m.ident/5.4);
   const k=(1.26*Math.exp(-.349*u)+.012)*(1+.51*Math.exp(-u*8));
   let y=515-236*smooth(1.6,6.6,u);
   const opacity=1-smooth(m.ident-.4,m.ident+1.18,tau);
   draw(pic,960,y,pic.w*k,pic.h*k,opacity,null,1+.31*punch);
  }
  if(m.lines.length&&t>m.cStart-.35&&t<m.exitTime+1){
   const now=m.frameZ(t);
   for(const line of m.lines){
    const z=now-line.index;
    const hh=.953*line.scale;
    if(z<-.5*hh||z>.5*hh+((1080-m.horizon)/(m.fadeEnd-m.horizon)-1)/m.k)continue;
    const key=JSON.stringify([o.color,line.type,line.text,line.fontSize,line.wide,line.align]);
    const pic=this.get(key,()=>bodyLayer(line,o.color));
    draw(pic,960,0,pic.w,hh,1,z);
   }
  }
 }
 dispose(){
  const gl=this.gl;for(const c of this.cache.values())gl.deleteTexture(c.tex);this.cache.clear();
  gl.deleteTexture(this.stars);gl.deleteTexture(this.planet);
  gl.deleteProgram(this.sky.program);gl.deleteProgram(this.letters.program);
 }
}
