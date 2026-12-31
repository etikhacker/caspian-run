// WebGL 2. World-space metres, positive view depth, scene color in linear space.
const projection = `uniform vec3 eye,driver;
uniform mat3 camera;
uniform vec4 lens;
uniform float time;
vec4 projectPoint(vec3 point){
  vec3 p=camera*(point-eye);
  return vec4(p.xy*lens.xy+lens.zw*p.z,1.001*p.z-.20,p.z);
}
`;
const sun = `const vec3 L=vec3(.4834,.7624,-.4302);
vec3 lightSpace(vec3 p){
  vec3 r=normalize(cross(L,vec3(0.,1.,0.)));
  return vec3(dot(p,r)/43.,dot(p,cross(r,L))/43.,-dot(p,L)/90.);
}
`;
export const vertex =
  `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in float flag;
layout(location=4) in vec4 instance;
uniform vec3 offset;
uniform float yaw,front,lean,rear;
uniform vec4 spinAngles;
uniform bool instanced,depthPass,inCabin,reflectPass;
` +
  projection +
  sun +
  `
out vec3 world,base,face;
flat out int kind;
void main(){
  float spin=instanced?instance.w:yaw;
  float c=cos(spin),s=sin(spin);
  mat3 model=mat3(c,0.,s,0.,1.,0.,-s,0.,c);
  vec3 local=point,n=normal;
  kind=int(flag+.5);
  if(kind==8||kind==9||kind==13){
    int index=(point.x>0.?2:0)+(point.z>0.?1:0);
    float wheel=spinAngles[index];
    vec2 hub=kind==13 ? vec2(sign(point.x)*1.285,.352) : vec2(sign(point.x)*1.46,.391);
    mat2 roll=mat2(cos(wheel),-sin(wheel),sin(wheel),cos(wheel));
    local.xy=roll*(local.xy-hub)+hub;
    n.xy=roll*n.xy;
    {
      float angle=point.x>0.?front:rear;
      vec2 center=vec2(hub.x,sign(point.z)*(kind==13 ? .87 : .94));
      mat2 steer=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      local.xz=steer*(local.xz-center)+center;
      n.xz=steer*n.xz;
    }
  }else if(lean!=0.){
    // Suspension roll about the chassis center, leaving the tires planted.
    mat2 tilt=mat2(cos(lean),-sin(lean),sin(lean),cos(lean));
    vec2 pivot=inCabin?vec2(0.):vec2(.39,0.);
    local.yz=tilt*(local.yz-pivot)+pivot;
    n.yz=tilt*n.yz;
  }
  if(kind==2){
    vec3 phase=local.x*vec3(.63,1.27,-1.51)+local.z*vec3(.94,-.52,2.24)
               -time*vec3(2.18,1.72,3.23);
    vec3 amp=vec3(.18,.09,.042);
    local.y+=dot(amp,sin(phase));
    vec3 slope=amp*cos(phase);
    n=normalize(vec3(-dot(slope,vec3(.63,1.27,-1.51)),1.,-dot(slope,vec3(.94,-.52,2.24))));
  }
  world=model*local+(instanced?instance.xyz:offset);
  face=model*n;base=color;
  gl_Position=depthPass?vec4(lightSpace(world-driver),1.):projectPoint(reflectPass?world*vec3(1.,-1.,1.):world);
}`;

export const depthFragment = `#version 300 es
precision highp float;
void main(){}`;

export const fragment =
  `#version 300 es
precision highp float;
precision highp int;
in vec3 world,base,face;
flat in int kind;
uniform vec3 goal;
uniform bool cutaway,reflectPass,inCabin;
uniform float rainfall;
uniform vec2 viewport;
uniform sampler2D puddleMap;
uniform vec4 launches[4];
uniform vec4 sirens;
uniform float heading,boost;
uniform highp sampler2D shadowMap;
uniform sampler2D asphaltMap;
out vec4 result;
` +
  projection +
  sun +
  `
float visibility(vec3 n){
  vec3 p=lightSpace(world-driver)*.5+.5;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>.498)return 1.;
  float bias=.00065+.0009*(1.-max(dot(n,L),0.));
  float count=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
    count+=step(p.z-bias,texture(shadowMap,p.xy+vec2(i,j)/1024.).r);
  return mix(.18+.82*count/9.,1.,smoothstep(.42,.498,edge));
}
const float PI=3.141593;
// GGX normal distribution, Schlick Fresnel and Smith geometry.
vec3 brdf(vec3 n,vec3 v,float rough,float metal,vec3 albedo){
  vec3 h=normalize(v+L);
  float nv=max(dot(n,v),.001),nl=max(dot(n,L),.0),nh=max(dot(n,h),0.);
  float a2=rough*rough*rough*rough;
  float d=nh*nh*(a2-1.)+1.;
  float D=a2/(PI*d*d+.00001), k=(rough+1.)*(rough+1.)*.125;
  float G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
  vec3 F=mix(vec3(.045),albedo,metal);
  F+=(1.-F)*pow(clamp(1.-dot(h,v),0.,1.),5.);
  return ((1.-F)*(1.-metal)*albedo/PI+F*D*G/max(4.*nv*nl,.001))*nl;
}
vec3 atmosphere(vec3 c,float d,vec3 ray){
  float horizon=exp(-max(world.y,0.)*.042);
  float air=1.-exp(-.0105*max(d-5.,0.)*(.36+.64*horizon));
  float mu=clamp(dot(ray,L),-1.,1.);
  float mie=.36/pow(1.64-1.6*mu,1.5);
  vec3 scatter=vec3(.067,.117,.235)*(.69+.34*mu*mu)+vec3(.32,.11,.052)*horizon*(.3+mie);
  return mix(c,scatter,air);
}
void main(){
  vec3 ray=world-eye,v=-normalize(ray);
  if(reflectPass && world.y<.06) discard;
  // Cut away only foreground port geometry obscuring the chase camera.
  if(cutaway && world.y>.2){
    vec3 sight=driver+vec3(0.,.65,0.)-eye;
    float t=dot(ray,sight)/dot(sight,sight);
    if(t>0. && t<.98 && length(ray-sight*t)<2.6)discard;
  }
  vec3 n=normalize(dot(face,v)<0.?-face:face);
  float rough=.65,metal=.08;
  vec3 albedo=pow(base,vec3(2.2));
  vec2 q=world.xz;
  float wet=0.;
  if(kind==7){
    vec4 sampleN=texture(asphaltMap,q*.215);
    wet=rainfall*(.38+.62*smoothstep(.38,.65,texture(asphaltMap,q*.048).a));
    n=normalize(n+vec3(sampleN.r-.5,0.,sampleN.g-.5)*(.28-.2*wet));
    rough=mix(.61,.18,wet);
    albedo*=mix(.86,.37,wet);
  }
  if(kind==2){
    // Independent cross-ripples, with shorter wavelengths fading at distance.
    vec2 flow=q+.13*sin(q.yx*2.3+time);
    vec3 ripple=cos(flow.x*vec3(4.5,-6.2,9.3)+flow.y*vec3(2.7,4.4,12.)-
                    time*vec3(3.9,4.7,6.4));
    n.xz+=vec2(dot(ripple,vec3(.066,-.043,.028)),dot(ripple,vec3(.04,.057,.05)))
          *(1.-smoothstep(22.,85.,length(ray)));
    n=normalize(n);
    rough=.19;
  }
  vec2 facade = vec2(abs(n.x) > abs(n.z) ? q.y : q.x, world.y);
  if(kind==11){
    vec4 grain=texture(asphaltMap,facade*.21);
    vec3 tangent=normalize(vec3(n.z,0.,-n.x)+vec3(.001,0.,0.));
    n=normalize(n+.16*((grain.r-.5)*tangent+vec3(0.,grain.g-.5,0.)));
    rough=.34+.39*grain.a;
    metal=.29;
    albedo*=.72+.45*grain.a;
  }
  if(kind==12){rough=.13;metal=.67;}
  if(kind==3){metal=.46;rough=.228;}
  if(kind==4){metal=.69;rough=.125;}
  if(kind==8){metal=.62;rough=.34;}
  vec3 r=reflect(-v,n);
  float fres=pow(clamp(1.-dot(n,v),0.,1.),4.);
  float sunlit=visibility(n);
  vec3 sky=mix(vec3(.026,.036,.064),vec3(.21,.414,.72),smoothstep(-.23,.7,r.y));
  vec3 lit=albedo*(vec3(.32,.45,.65)+.21*n.y)+brdf(n,v,rough,metal,albedo)*vec3(2.78,2.63,2.64)*sunlit;
  if(kind==3||kind==4||kind==8){
    float edge=exp(-abs(r.y-.24)*22.);
    vec3 clearcoat=sky*(.12+.88*fres)+edge*vec3(.75,.91,1.)*.53;
    lit+=clearcoat*(kind==4?1.26:.82);
    if(kind==3)lit+=albedo*.36;
  }
  if(kind==12){
    // Transoms, aluminum mullions and individual occupied rooms.
    vec2 uv=facade*vec2(.81,1.0/2.1);
    vec2 cell=floor(uv);
    float noise=fract(sin(dot(cell,vec2(17.17,73.31)))*1951.32);
    vec2 frame=abs(fract(uv)-.5);
    vec2 fade=max(fwidth(uv),vec2(.01));
    vec2 pane=1.-smoothstep(vec2(.46,.43)-fade,vec2(.46,.43)+fade,frame);
    vec3 windows=sky*(.32+fres)+vec3(.012,.047,.08);
    windows+=mix(vec3(.11,.41,.55),vec3(.96,.46,.15),step(.86,noise))
      *smoothstep(.43,.56,noise+.16*sin(time*.33+noise*23.))*(.62+.3*cos(uv.y*48.));
    lit=mix(lit*.4,windows,pane.x*pane.y);
  }
  if(kind==1)lit=albedo*2.5;
  if(kind==10)lit=vec3(.003,.004,.008);
  if(kind==9)lit+=albedo*.95;
  if(kind==5||kind==6)lit=albedo*(1.65+sin(time*15.+float(kind)*3.14)*1.5);
  if(kind==2){
    float shore=min(q.x-115.,130.-q.x);
    float canal=step(0.,shore)*step(9.25,q.y)*step(q.y,140.25);
    float crest=smoothstep(-1.39,-1.03,world.y);
    float edge=canal*exp(-max(shore,0.)*.66);
    float sparkle=pow(max(dot(r,normalize(vec3(.5,.31,-.8))),0.),45.);
    float facing=smoothstep(.05,.68,r.y);
    vec3 horizon=mix(vec3(.34,.16,.125),vec3(.02,.12,.29),facing);
    vec3 deep=mix(vec3(.003,.039,.092),vec3(.006,.24,.29),.23+crest*.61+edge*.16);
    lit=mix(deep,horizon,.12+.65*fres)+vec3(1.,.6,.28)*sparkle;
    lit+=vec3(.13,.46,.53)*smoothstep(.15,.43,n.z)*(.2+.8*crest);
    // Broken streaks of quay and bridge lights on moving crests.
    vec2 warped=q+n.xz*vec2(3.3,4.6);
    float pier=abs(mod(warped.y-36.75+2.,4.)-2.);
    float span=abs(mod(warped.y-17.75+19.,38.)-19.);
    float fleck=smoothstep(.04,.29,abs(n.x+.6*n.z));
    vec3 lamps=mix(vec3(.08,.85,1.),vec3(1.,.44,.12),step(122.5,q.x));
    lit+=lamps*canal*exp(-max(shore,0.)*.46-pier*2.5)*(.17+fleck);
    lit+=vec3(1.,.49,.13)*canal*exp(-abs(span-4.)*.74)*fleck*.84;
    float foam=1.-smoothstep(.06,.48+crest*.62,shore+.15*sin(q.y*6.+time*3.));
    lit=mix(lit,vec3(.56,.86,.9),canal*foam*(.35+.55*fleck));
    vec2 quay=max(abs(q-vec2(85.,74.75))-vec2(83.5,65.5),0.);
    float bank=length(quay);
    float trail=0.;
    for(int i=0;i<4;i++){
      vec2 delta=q-launches[i].xy,dir=launches[i].zw;
      float back=-dot(delta,dir);
      float side=abs(dot(delta,vec2(-dir.y,dir.x)));
      float line=abs(side-.32-.27*back-n.x*.77);
      trail+=smoothstep(-1.,2.,back)*(1.-smoothstep(3.,17.,back))*(1.-smoothstep(.08,.87,line));
    }
    float ribbons=sin(atan(v.x,v.z)*84.+n.x*7.+n.z*6.);
    lit+=mix(vec3(.14,.49,1.),vec3(1.,.38,.089),step(.0,ribbons))*
      pow(abs(ribbons),6.)*(.1+fleck*.57)*smoothstep(.2,4.,bank);
    lit+=vec3(.46,.79,.93)*(trail+(1.-canal)*(1.-smoothstep(.07,1.61,bank)))*(.41+.55*fleck);
    lit*=.58+.42*sunlit;
  }
  if(kind==7){
    if(wet>.001 && !reflectPass){
      vec2 cell=q*2.12;
      float seed=fract(sin(dot(floor(cell),vec2(18.17,57.39)))*4234.);
      float age=fract(time*(1.55+seed)+seed*12.);
      vec2 delta=fract(cell)-.5+.43*(vec2(seed,fract(seed*13.))-.5);
      float ring=(1.-smoothstep(.006,.039,abs(length(delta)-age*.26)))*(1.-age);
      vec2 at=gl_FragCoord.xy/viewport+n.xz*.09+ring*delta*.034;
      vec3 mirrorColor=texture(puddleMap,at).rgb;
      lit+=wet*(mirrorColor*(.29+.64*fres)+ring*vec3(.04,.09,.14));
    }
    vec2 rel=q-driver.xz;
    vec2 local=vec2(dot(rel,vec2(cos(heading),sin(heading))),dot(rel,vec2(-sin(heading),cos(heading))));
    lit+=sky*(.045+.33*wet)*(.16+fres);
    lit*=.21+.79*smoothstep(.67,1.36,length(local/vec2(2.52,1.19)));
    float cones=exp(-pow(abs(abs(local.y)-.62)/(.39+max(local.x,0.)*.15),2.));
    lit+=vec3(.31,.52,.78)*smoothstep(1.81,2.46,local.x)*max(0.,1.-local.x/11.)*cones;
    lit+=mix(vec3(.96,.016,.02),vec3(.01,.91,1.),boost)*smoothstep(1.87,2.38,-local.x)*exp(-abs(local.x+2.5)*(.88-boost*.64)-abs(abs(local.y)-.66)*2.);
    lit+=vec3(1.,.27,.015)*exp(-.49*distance(q,goal.xz));
    lit+=mix(vec3(.03,.15,.9),vec3(.92,.015,.055),.5+.5*sin(time*16.))*
       (exp(-.44*distance(q,sirens.xy))+exp(-.44*distance(q,sirens.zw)));
    vec2 pole=mod(q-vec2(14.7,21.06)+vec2(12.5,9.5),vec2(25.,19.))-vec2(12.5,9.5);
    lit+=vec3(.84,.41,.08)*exp(-length(pole)*.53);
    lit+=vec3(.25,.49,.83)*exp(-abs(pole.x)*1.33-abs(pole.y)*.18)*wet*fres;
  }
  if(kind==0 && world.y>.3 && world.y<7. && abs(n.y)<.1){
    lit*=.66+.33*smoothstep(.0,4.,world.y)+.12*step(.83,fract((q.x+q.y)*2.15));
  }
  if(inCabin && kind!=1) lit+=albedo*.42;
  result=vec4(atmosphere(lit,length(ray),-v),1.);
}`;

export const skyVertex = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(uv*2.-1.,.9999,1.);
}`;
export const skyFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform float aspect;
out vec4 outColor;
void main(){
  vec2 p=uv-vec2(.755,.858);p.x*=aspect;
  float d=length(p);
  vec3 sky=mix(vec3(.52,.146,.094),vec3(.005,.016,.062),smoothstep(.43,.975,uv.y));
  sky+=vec3(.38,.184,.072)*exp(-d*10.)+vec3(.98,.84,.6)*(1.-smoothstep(.043,.046,d));
  outColor=vec4(sky,1.);
}`;
export const postFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D scene;
uniform highp sampler2D zBuffer;
uniform float time,rainfall;
uniform bool cockpit;
float randomCell(vec2 p){
  vec3 a=fract(p.xyx*vec3(.134,.143,.101));
  a+=dot(a,a.yzx+31.1);
  return fract((a.x+a.y)*a.z);
}
vec3 rainOverlay(vec3 col,vec2 pixel,float depth){
  vec2 p=(uv-.5)*vec2(pixel.y/pixel.x,1.);
  float drops=0.;
  for(int i=0;i<3;i++){
    float index=float(i);
    vec2 q=vec2(p.x+.13*p.y,p.y+time*(1.2+index*.84))*vec2(48.+index*17.,7.+index*2.);
    float seed=randomCell(floor(q)+index);
    vec2 sampleAt=fract(q)-.5+.68*(vec2(fract(seed*91.),fract(seed*23.))-.5);
    drops+=step(.79,seed)*(1.-smoothstep(.007,.066,abs(sampleAt.x)))*
      (1.-smoothstep(.01,.123,abs(sampleAt.y)))*smoothstep(1.,3.+index*4.,depth);
  }
  col+=vec3(.26,.39,.61)*drops;
  if(!cockpit || depth<.63 || p.y<-.095 || p.y>.425) return col;
  vec2 q=p*vec2(42.,37.);
  float seed=randomCell(floor(q));
  float age=fract(seed*5.+time*(.22+seed*.23));
  vec2 v=fract(q)-.5+.62*(vec2(fract(seed*17.),fract(seed*9.))-.5);
  v.y+=.13*age*age;
  float d=length(v*vec2(1.,.81))/(.06+.112*seed);
  float phase=fract(time*.64), cycle=sin(3.14159*min(phase/.61,1.));
  float angle=.025+1.87*cycle*cycle;
  vec2 arm=p-vec2(-.21,-.118);
  arm.x-=.565*clamp(floor((arm.x+.16)/.565),0.,1.);
  float theta=atan(arm.y,arm.x),r=length(arm);
  float crossTime=.61*asin(sqrt(clamp((theta-.025)/1.87,0.,1.)))/3.14159;
  float clear=min(fract(phase-crossTime),fract(phase-.61+crossTime));
  float swept=step(.025,theta)*step(theta,1.895)*step(.03,r)*step(r,.43);
  float mask=mix(1.,smoothstep(.05,.7,clear),swept)*smoothstep(0.,.09,age)*(1.-smoothstep(.79,1.,age));
  float water=(1.-smoothstep(.66,1.1,d))*mask;
  col=mix(col,texture(scene,uv+v*.044).rgb,water*.65);
  col+=water*(smoothstep(.43,.93,d)*.13+(1.-smoothstep(.015,.067,length(v-vec2(-.025,.044))))*.55);
  if(abs(theta-angle)*r<.004 && r<.43 && r>.018) col=vec3(.009,.015,.023);
  return col;
}
out vec4 outColor;
float depth(vec2 at){return .1/(1.0005-texture(zBuffer,at).r);}
void main(){
  vec2 px=1./vec2(textureSize(scene,0));
  vec3 c=texture(scene,uv).rgb;
  float z=depth(uv),ao=0.;
  vec3 halo=vec3(0.);
  for(int i=0;i<12;i++){
    float t=float(i)*2.39996;
    vec2 offset=vec2(cos(t),sin(t))*(.3+.7*float(i)/12.)*px;
    float dz=z-depth(uv+offset*clamp(165./max(z,.1),3.,13.));
    ao+=smoothstep(.018,.22,dz)*(1.-smoothstep(.24,1.6,dz));
    vec3 nearColor=texture(scene,uv+offset*9.).rgb;
    halo+=nearColor*smoothstep(.58,1.,max(max(nearColor.r,nearColor.g),nearColor.b));
  }
  c=c*(1.-ao*.034)+halo*.032;
  if(rainfall>.5) c=rainOverlay(c,px,z);
  // Cool lower registers, warmer highlights, filmic shoulder.
  c*=mix(vec3(.88,1.02,1.14),vec3(1.13,1.,.91),smoothstep(.03,.69,dot(c,vec3(.299,.587,.114))));
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  c*=1.-.29*smoothstep(.3,.72,length(uv-.5));
  outColor=vec4(pow(max(c,vec3(0.)),vec3(.4545)),1.);
}`;
