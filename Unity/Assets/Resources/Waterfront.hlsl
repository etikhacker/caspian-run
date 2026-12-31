#ifndef CASPIAN_WATERFRONT
#define CASPIAN_WATERFRONT

// Boat centres and headings in world XZ, updated once per frame.
float4 _CaspianLaunch[4];

float Offshore(float2 p)
{
    float2 q = abs(p-float2(85,-74.75))-float2(83.5,65.5);
    return smoothstep(-2,9,max(q.x,q.y));
}

// The long swells are also sampled by the boat controller.
float3 Swell(float2 p, float t)
{
    float offshore=Offshore(p);
    float4 kx=float4(.38,-.75,1.23,-1.51);
    float4 kz=float4(-.57,-.26,.69,2.24);
    float4 phase=p.x*kx+p.y*kz+t*float4(1.27,1.71,-2.14,2.92);
    float4 amplitude=lerp(float4(.07,.067,.051,.024),float4(.227,.13,.064,.028),offshore);
    float4 slope=cos(phase)*amplitude;
    return float3(-dot(slope,kx),dot(sin(phase),amplitude),-dot(slope,kz));
}

float QuayDistance(float2 p)
{
    float dz=abs(p.y+74.75)-65.5;
    float dx=min(abs(p.x-58.25)-56.75,abs(p.x-149.25)-19.25);
    return length(max(float2(dx,dz),0));
}

void WaterSurface(float3 p,float3 v,inout float3 n,inout SurfaceData s)
{
    float t=_Time.y;
    float2 uv=p.xz;
    float coast=Offshore(uv);
    float bank=QuayDistance(uv);
    float dist=length(_WorldSpaceCameraPos-p);
    float detail=1-smoothstep(28,115,dist);
    float2 wave=float2(noise2d(uv*float2(2.35,4.6)+float2(.7,-1.76)*t),
                       noise2d(uv*float2(4.1,2.2)+float2(-1.45,.81)*t));
    float streak=noise2d(uv*float2(.63,2.1)+wave*.53-float2(.63,.87)*t);
    float2 ripple=wave-.5;
    n=normalize(n+float3(ripple.x,0,ripple.y)*(.085+.23*detail));
    float3 reflection=reflect(-v,n);
    float fresnel=pow(1-saturate(dot(n,v)),3);
    float crest=smoothstep(.14,.54,p.y+1.31+streak*.21);
    float3 deep=lerp(float3(.004,.067,.113),float3(.002,.038,.088),coast);
    s.albedo=lerp(deep,float3(.027,.235,.31),.42*crest+.32*fresnel);
    s.smoothness=.89;
    s.metallic=.19;
    float foam=(1-smoothstep(.04,.96+streak*.85,bank))*smoothstep(.17,.7,wave.x+.26*wave.y);
    foam+=coast*smoothstep(.40,.58,p.y+1.31+ripple.x*.21)*smoothstep(.42,.86,streak);
    float wake=0;
    [unroll] for(int j=0;j<4;j++)
    {
        float4 boat=_CaspianLaunch[j];
        float2 delta=uv-boat.xy;
        float behind=-dot(delta,boat.zw);
        float side=abs(dot(delta,float2(-boat.w,boat.z)));
        float wakeLine=abs(side-(.32+.295*behind+streak*.46));
        float fade=smoothstep(-1,2,behind)*(1-smoothstep(2,17,behind));
        wake+=fade*(1-smoothstep(.02,.74,wakeLine)+.46*(1-smoothstep(.12,1.15,side)));
    }
    foam=saturate(foam+wake*(.35+wave.y));
    // Break the skyline into vertical ribbons running towards the viewer.
    float2 ray=normalize(-v.xz+float2(.0001,.0001));
    float sector=atan2(ray.y,ray.x)*14;
    float ridges=sector+.66*ripple.x+.52*ripple.y+.25*n.x;
    float band=1-smoothstep(.015,.27,abs(frac(ridges)-.5));
    float3 ribbon=lerp(float3(.15,.63,1),float3(1,.41,.108),step(.53,hash21(float2(floor(ridges),16.1))));
    float glitter=pow(saturate(.47+streak*.4+ripple.y*.71),4);
    float sky=pow(saturate(dot(reflection,normalize(float3(.53,.6,-.59)))),58);
    float strip=1-smoothstep(0,4.5,bank+1.3*ripple.x);
    float3 marker=lerp(float3(.038,.65,1),float3(1,.33,.055),step(122.5,p.x));
    if (coast>.05) marker=ribbon;
    s.emission=strip*marker*glitter*1.2 + float3(.045,.1,.17)*fresnel
       +coast*(ribbon*band*glitter*.62+float3(.66,.82,1)*sky*2.7)
       +float3(.49,.79,.88)*foam*(.68+streak*.47);
    s.albedo+=foam*.25;
}

void Rooms(float3 p,float3 n,float3 v,inout SurfaceData s)
{
    // Every room keeps a stable palette. Only a few change occupancy at once.
    float along=dot(p.xz,float2(n.z,-n.x));
    float2 coord=float2(along/1.45,(p.y-.26)/2.1);
    if(p.y<3.3) coord.y=(p.y-.26)/3.06;
    else coord.y=(p.y-3.66)/2.1;
    float2 cell=floor(coord);
    float2 uv=frac(coord);
    float seed=hash21(cell+floor(dot(n,p)*2)*.719);
    float timer=_Time.y*.054+seed*16.23;
    float litRoom=smoothstep(.32,.52,seed);
    if(seed<.25) litRoom=smoothstep(.58,.74,sin(timer*3.72));
    float2 edge=min(uv,1-uv);
    float glass=smoothstep(.025,.052,edge.x)*smoothstep(.06,.09,edge.y);
    float shift=dot(v.xz,float2(n.z,-n.x))*.13;
    float2 room=uv+float2(shift,v.y*.16);
    float shade=lerp(.22,1,smoothstep(.12,.78,room.y));
    shade*=1-.71*step(.79+seed*.2,room.y);
    float blinds=smoothstep(.5,.8,seed)*(1-smoothstep(18,40,distance(p,_WorldSpaceCameraPos)));
    shade*=1-.37*blinds*step(.68,frac(room.y*11));
    float column=1-smoothstep(.012,.041,abs(room.x-.33-seed*.25));
    shade*=1-.53*column;
    float3 tint=lerp(float3(.17,.62,.94),float3(1,.54,.19),step(.42,frac(seed*7.53)));
    s.albedo=lerp(float3(.019,.031,.056),s.albedo*.67,glass);
    s.smoothness=lerp(.43,.91,glass);
    s.emission=glass*(s.albedo*.19+tint*litRoom*shade*(.51+.78*frac(seed*11.7)));
    // Distant offices sit behind darker glass and have wider window frames.
    if (Offshore(p.xz)>.9)
        s.emission*=.54*smoothstep(.06,.12,edge.x)*smoothstep(.14,.23,edge.y);
}
#endif
