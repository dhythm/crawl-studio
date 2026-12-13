const flatVertex=`#version 300 es
out vec2 uv;
void main(){
 vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);
}`;
const spaceFragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D stars,planetTex;
uniform float t,alpha,opening,punch,brightness,pan,elapsed,hasPlanet,beacon,lead;
float sat(float a){return clamp(a,0.,1.);}
float sq(float v){return v*v;}
float hash(vec2 a){
 vec3 p=fract(a.xyx*.1031);
 p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
vec3 sparkle(vec2 p,vec3 tint,float s){
 float d=length(p)/s;
 float x=abs(p.x)/s,y=abs(p.y)/s;
 float i=2.65*exp(-.073*d*d)+.44*exp(-.083*d)+.16*exp(-.018*d)+.06*exp(-.004*d);
 i+=.72*exp(-y*.55-x*.013)+.19*exp(-y*.16-x*.0045)+.63*exp(-x*.96-y*.043);
 return tint*i;
}
vec3 sun(vec2 p,float intensity){
 float d=length(p),x=abs(p.x),y=abs(p.y);
 float a=atan(p.y,p.x);
 float spikes=(.74+.26*cos(a*8.0))*(.8+.12*sin(34.*a)+.05*sin(112.*a)+.03*sin(174.*a));
 vec3 glow=vec3(1.,.57,.25)*(.72*exp(-.005*d)+.155*exp(-.002*d)+2.5*exp(-.022*d));
 glow+=vec3(1.,.91,.69)*(2.0*exp(-.042*d)+3.2*exp(-sq(.052*d)));
 glow+=vec3(.8,.44,.24)*spikes*exp(-.007*d)*.48;
 glow+=vec3(.89,.64,.45)*(.43*exp(-x*.004-y*.07)+.67*exp(-x*.003-y*.54));
 glow+=vec3(.23,.39,.66)*exp(-x*.002-y*.19)*.32;
 vec2 axis=vec2(960.,540.)-(p*-1.+uv*vec2(1920.,1080.));
 float g=length(p-axis*1.62);
 glow+=vec3(.27,.61,1.)*(.08*exp(-g*.023)+.026*exp(-sq((g-48.)*.065)));
 glow+=vec3(1.,.48,.18)*(.1*exp(-length(p-axis*.68)*.04)+.08*exp(-length(p-axis*1.34)*.082));
 return glow*intensity;
}
vec3 satellite(vec3 bg,vec2 p,float r,vec3 light){
 float d=length(p)/r;
 if(d>1.1)return bg;
 vec2 z=p/r;
 vec3 n=vec3(z,sqrt(max(0.,1.-d*d)));
 vec2 coord=vec2(.4,.4)+n.xy*vec2(.085,.18)+n.z*.061;
 vec3 soil=texture(planetTex,coord).rgb;
 float l=dot(n,light);
 float diffuse=pow(max(l,0.),.75);
 float rim=pow(sat(1.-n.z),2.);
 vec3 surface=vec3(.013,.018,.033)+diffuse*(.17+.66*soil.r+.08*soil.g)*vec3(1.,.86,.72);
 surface+=vec3(.67,.72,.86)*rim*(.07+.41*diffuse);
 return mix(bg,surface,1.-smoothstep(.994,1.008,d));
}
vec3 world(vec3 sky,vec2 p,float a){
 float rise=clamp(elapsed*.148,0.,1.);
 float r=2210.+rise*35.;
 vec2 c=vec2(626.-rise*43.,r+1390.-a*864.-rise*88.);
 vec2 delta=p-c;
 float offset=length(delta)-r;
 float sunX=1310.+rise*31.;
 float under=c.y-sqrt(r*r-sq(sunX-c.x));
 vec2 source=vec2(sunX,under+50.-rise*78.);
 vec2 toward=p-source;
 float flare=pow(smoothstep(.35,.92,rise),1.55);
 float along=exp(-sq((p.x-sunX)/618.));
 vec3 skyColor=vec3(.17,.47,1.);
 vec3 dayColor=vec3(.72,.88,1.);
 vec3 horizon=mix(skyColor,vec3(1.,.72,.48),pow(along,3.)*.95);
 vec3 nearest=mix(dayColor,vec3(1.,.91,.71),pow(along,1.4));
 if(offset>-.92){
   float y=max(0.,offset);
   sky+=horizon*(.33+.67*along)*(.23*exp(-y*.013)+.62*exp(-y*.048)+.82*exp(-y*.22));
   sky+=nearest*(.45+.55*along)*exp(-y*.52);
   sky+=vec3(.69,.28,.066)*along*along*.45*exp(-.005*y);
 }
 if(offset<1.1){
   vec2 q=delta/r;
   float z=sqrt(max(1.-dot(q,q),0.));
   vec3 n=vec3(q,z);
   vec3 l=normalize(vec3(.622,-.65,-1.31));
   vec2 s=vec2(.436,.065)+vec2(.66*n.x-.074*z,1.025*z+.26*n.x)*.886+vec2(-.018,.008)*rise;
   vec3 m=texture(planetTex,s).rgb;
   vec3 m2=texture(planetTex,vec2(-s.y,s.x)*.67+vec2(.15,.76)).rgb;
   vec3 m3=texture(planetTex,s*3.94+vec2(.14,0.)).rgb;
   float cloud=sat(.85*m.g+.24*m2.g+.21*(m3.g-.42));
   float land=smoothstep(.38,.7,m.r);
   float dotL=dot(n,l);
   float lit=smoothstep(-.28,.41,dotL);
   float tZone=smoothstep(-.17,.23,dotL);
   float height=pow(sat(1.-n.z),2.5);
   float incidence=sat(dotL+.055);
   vec3 ocean=vec3(.013,.062,.134)+.025*m2.r;
   vec3 terra=vec3(.12,.115,.107)*(.28+.7*m.r);
   vec3 base=mix(ocean,terra,land);
   float horizonGloss=pow(sat(dot(n,normalize(l+vec3(0.,0.,1.)))),30.);
   base+=vec3(.93,.59,.35)*horizonGloss*(1.-land)*(.62+rise*.45);
   float shadows=texture(planetTex,s+vec2(-.001,.0018)).g;
   base*=1.-.63*shadows;
   base+=.31*vec3(.73,.76,.8)*cloud*(.39+.7*m3.r)*(.69+.31*(cloud-shadows));
   vec3 direct=mix(vec3(1.,.45,.235),vec3(1.,.91,.77),smoothstep(-.083,.23,dotL));
   vec3 surface=base*direct*(pow(incidence,.62)*1.19+.038);
   surface+=vec3(.006,.011,.024)+vec3(.016,.049,.124)*(height+.19)*(1.+.47*cloud);
   float network=smoothstep(.018,.62,m.b)*.78+smoothstep(.1,.67,m3.b)*(.22+.66*m.b);
   float pattern=hash(floor(s*vec2(4250.,2080.)));
   float cities=network*(.46+.58*pattern)*(1.-.73*cloud)*(1.-tZone);
   surface+=cities*vec3(1.,.54,.145)*1.47;
   surface+=vec3(.095,.249,.52)*height*(.49+1.7*lit);
   surface+=horizon*(.32+.67*along)*(.58*exp(.039*offset)+.92*exp(.20*offset));
   surface+=nearest*exp(.52*offset)*.92;
   surface+=vec3(.79,.28,.074)*pow(along,2.)*(.75*exp(.012*offset)+.15*exp(.0034*offset));
   sky=mix(surface,sky,smoothstep(-.98,.93,offset));
 }
 sky+=sun(toward,flare*.83);
 return sky;
}
void main(){
 vec2 p=uv*vec2(1920.,1080.);
 vec2 f=p-vec2(960.,536.);
 vec2 rel=f/vec2(960.,540.);
 float screen=length(rel);
 float depth=length(f)/1030.;
 float motion=.0034*t;
 float drift=sin(motion)*36.;
 // Pitch down from deep space to the glowing limb.
 vec2 coord=vec2(1024.,580.)+f*(.99-.012*pan-.026*punch)+vec2(drift+8.*sin(t*.021),pan*632.+23.*sin(t*.016));
 vec3 sky=texture(stars,coord/vec2(2048.,1792.)).rgb;
 float night=smoothstep(0.,1.15,t);
 sky*=brightness*(1.11-.17*depth*depth);
 sky*=1.-opening*(.91-.075*night);
 sky+=opening*vec3(.004,.023,.063)*exp(-sq(depth*1.89));
 if(punch>.001){
   vec2 ray=f*.000019*punch;
   vec3 streak=vec3(0.);
   for(int i=0;i<10;i++)streak+=texture(stars,coord/vec2(2048.,1792.)+ray*float(i)).rgb;
   sky+=streak*vec3(.26,.27,.31)*punch+vec3(.35,.22,.08)*exp(-depth*2.6)*punch;
 }
 if(beacon>0.){
   vec2 b=f-vec2(0.,lead);
   sky+=sparkle(b,vec3(.38,.73,1.),.72)*beacon;
   float rr=length(b*vec2(1.,2.95));
   float ripple=max(0.,1.-abs(rr-mod(t*38.,100.))*.9)*(1.-mod(t*38.,100.)/100.);
   sky+=vec3(.26,.63,1.)*.28*ripple*beacon;
 }
 if(pan>0. && hasPlanet>.5){
   sky=satellite(sky,p-vec2(338.+elapsed*1.2,1225.-pan*970.-elapsed*2.6),90.,normalize(vec3(.83,.31,-.41)));
   sky=satellite(sky,p-vec2(576.+elapsed*.65,1185.-pan*1039.-elapsed*2.4),20.,normalize(vec3(.8,.5,-.35)));
   sky=world(sky,p,pan);
 }
 sky*=1.-.115*sq(depth);
 float grain=(hash(gl_FragCoord.xy)-.5)*.005;
 color=vec4(max(vec3(0.),sky+grain)*alpha,1.);
}`;
const planeVertex=`#version 300 es
uniform vec4 quad;
uniform vec4 perspective;
out vec2 vTex;
void main(){
 vec2 v=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
 vTex=v;
 vec2 p=(v-.5)*quad.zw;
 float w=1.;
 vec2 xy=quad.xy+p;
 if(perspective.x>.5){
   float horizon=perspective.y;
   float offset=perspective.z;
   float k=perspective.w;
   w=1.+(offset-p.y)*k;
   xy=vec2(960.*w+p.x,horizon*w+1080.-horizon);
 }
 gl_Position=vec4(xy.x/960.-w,w-xy.y/540.,0.,w);
}`;
const planeFragment=`#version 300 es
precision highp float;
uniform sampler2D ink;
uniform vec4 shade;
uniform float height;
in vec2 vTex;
out vec4 color;
void main(){
 vec4 p=texture(ink,vTex);
 float y=1080.-gl_FragCoord.y*(1080./height);
 float fade=(shade.y>0.)?smoothstep(shade.z,shade.y,y):1.;
 color=vec4(p.rgb*shade.w,p.a)*shade.x*fade;
}`;
