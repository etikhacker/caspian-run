// Camera-space projection keeps the world in metres. Surface flags are flat per triangle.
export const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in float flag;
uniform vec3 eye, offset;
uniform mat3 camera;
uniform vec4 lens;
uniform float yaw;
out vec3 world, base, face;
flat out int kind;
void main(){
  float c=cos(yaw),s=sin(yaw);
  mat3 model=mat3(c,0.,s, 0.,1.,0., -s,0.,c);
  world=model*point+offset;
  face=model*normal; base=color; kind=int(flag+.5);
  vec3 p=camera*(world-eye);
  gl_Position=vec4(p.x*lens.x+lens.z*p.z,p.y*lens.y+lens.w*p.z,1.001*p.z-.20,p.z);
}`;

export const fragment = `#version 300 es
precision highp float;
in vec3 world,base,face;
flat in int kind;
uniform vec3 eye,driver,goal;
uniform vec4 sirens;
uniform float time,heading,boost;
out vec4 outColor;

float noise(vec2 p){return fract(sin(dot(p,vec2(78.42,37.84)))*1758.13);}
void main(){
  vec3 ray=world-eye;
  float dist=length(ray);
  vec3 view=-normalize(ray);
  vec3 n=dot(face,view)<0.?-face:face;
  float light=max(0.,dot(n,normalize(vec3(.45,.92,.28))));
  float rim=pow(1.-clamp(dot(view,n),0.,1.),3.);
  vec3 lit=base*(vec3(.53,.63,.78)+light*.39)+vec3(.06,.13,.21)*rim;
  if(kind==1)lit=base*1.25;
  if(kind==3)lit=base*(.85+light*.48)+rim*vec3(.18,.26,.36);
  if(kind==4)lit=mix(vec3(.04,.10,.18),vec3(.29,.73,.85),.15+rim*.83);
  if(kind==5||kind==6)lit=base*(.92+sin(time*16.+float(kind)*3.14)*.73);
  vec2 q=world.xz;
  if(kind==2){
    float r=sin(q.x*1.5+q.y*6.+time*2.)+sin(q.y*4.+time*3.+sin(q.x*2.));
    lit=vec3(.025,.13,.19)+vec3(.04,.11,.12)*max(0.,r*.65)+.26*step(1.91,r);
  }
  if(kind==7){
    vec2 rel=q-driver.xz;
    vec2 local=vec2(dot(rel,vec2(cos(heading),sin(heading))),dot(rel,vec2(-sin(heading),cos(heading))));
    float grain=noise(floor(q*19.));
    float puddle=.5+.5*sin(q.x*.87+sin(q.y*1.72)+grain*.58);
    lit*=vec3(.65,.72,.82);
    lit+=grain*.029+vec3(.066,.125,.154)*rim*puddle;
    lit+=vec3(.14,.08,.06)*pow(rim,2.)*smoothstep(.4,.9,puddle);
    lit*=1.-.74*(1.-smoothstep(.66,1.3,length(local/vec2(2.6,1.26))));
    float cones=exp(-pow(abs(abs(local.y)-.62)/(.36+max(local.x,0.)*.145),2.));
    lit+=vec3(.44,.72,.8)*smoothstep(1.81,2.46,local.x)*max(0.,1.-local.x/11.)*cones;
    lit+=mix(vec3(1.,.05,.04),vec3(0.,.91,1.),boost)*smoothstep(1.9,2.5,-local.x)*exp(-abs(local.x+2.5)*(.88-boost*.64)-abs(abs(local.y)-.66)*2.);
    lit+=vec3(.99,.38,.035)*exp(-.49*distance(q,goal.xz));
    float s=.5+.5*sin(time*16.);
    lit+=mix(vec3(.05,.14,.9),vec3(.91,.03,.13),s)*
       (exp(-.44*distance(q,sirens.xy))+exp(-.44*distance(q,sirens.zw)));
    vec2 pole=mod(q-vec2(14.7,21.06)+vec2(12.5,9.5),vec2(25.,19.))-vec2(12.5,9.5);
    lit+=vec3(.56,.32,.12)*exp(-length(pole)*.37);
    lit+=vec3(.14,.31,.40)*exp(-abs(pole.x)*1.3-abs(pole.y)*.17)*(.3+grain)*rim;
  }
  if(kind==0 && world.y>.3 && world.y<7.0 && abs(n.y)<.1) {
    float ribs=step(.83,fract((q.x+q.y)*2.15));
    lit*=.73+.18*smoothstep(.0,4.,world.y)+.10*ribs;
  }
  float fog=smoothstep(29.,178.,dist)*.89;
  vec3 haze=mix(vec3(.26,.215,.38),vec3(.075,.15,.28),clamp(world.y*.035,0.,1.));
  outColor=vec4(mix(lit,haze,fog),1.);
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
  vec2 p=uv-vec2(.76,.83);p.x*=aspect;
  float d=length(p);
  vec3 sky=mix(vec3(.68,.30,.31),vec3(.033,.083,.19),smoothstep(.46,1.,uv.y));
  sky+=vec3(.22,.18,.115)*exp(-d*10.)+vec3(.98,.76,.51)*(1.-smoothstep(.052,.054,d));
  outColor=vec4(sky,1.);
}`;
