#ifndef CASPIAN_WET_ROAD
#define CASPIAN_WET_ROAD
TEXTURE2D(_WetRoad);
SAMPLER(sampler_WetRoad);
float4x4 _WetVP;
float _Wetness;

void WetRoad(float3 p, float3 v, inout float3 n, inout SurfaceData surface)
{
    float2 uv=p.xz;
    float dist=length(p-_WorldSpaceCameraPos);
    float detail=1-smoothstep(10,44,dist);
    float2 grain=float2(noise2d(uv*31),noise2d(uv*31+1.71))-.5;
    float patches=noise2d(uv*.48)+noise2d(uv*2.42)*.18;
    float puddle=smoothstep(.41,.73,patches);
    surface.albedo*=.96+grain.x*.27;
    surface.occlusion=.94;
    surface.smoothness=.33;
    if(_Wetness<.5)
    {
        n=normalize(n+float3(grain.x,0,grain.y)*.13);
        return;
    }
    // Expanding raindrop rings in world space. Damp high frequencies at a distance.
    float2 q=uv*2.12;
    float seed=hash21(floor(q));
    float2 delta=frac(q)-.5+.54*float2(seed-.5,frac(seed*9)-.5);
    float age=frac(_Time.y*(1.3+seed)+seed*15);
    float radius=length(delta);
    float ring=(1-smoothstep(.005,.044,abs(radius-age*.24)))*(1-age)*detail*puddle*smoothstep(.18,.66,seed);
    float2 ripple=delta/max(.02,radius)*ring;
    float2 slope=grain*(.08-.059*puddle)*detail+.15*ripple;
    n=normalize(n+float3(slope.x,0,slope.y));
    surface.albedo*=.59-.25*puddle;
    surface.smoothness=.64+.32*puddle;
    surface.metallic=.07;
    float4 proj=mul(_WetVP,float4(p,1));
    float2 at=proj.xy/max(.01,proj.w)*.5+.5;
    float2 border=min(at,1-at);
    float visibility=smoothstep(0,.038,min(border.x,border.y))*(1-smoothstep(45,86,dist));
    float2 jitter=(grain*.013+ripple*.035)*detail;
    float2 address=at+jitter*(1.2-.73*puddle);
    float2 blur=float2(.0012,.003+.012*(1-puddle));
    float3 reflected=SAMPLE_TEXTURE2D(_WetRoad,sampler_WetRoad,address).rgb*.5
        +.25*SAMPLE_TEXTURE2D(_WetRoad,sampler_WetRoad,address-blur).rgb
        +.25*SAMPLE_TEXTURE2D(_WetRoad,sampler_WetRoad,address+blur).rgb;
    float fresnel=pow(1-saturate(v.y),3);
    surface.emission=reflected*(.23+.61*puddle)*(.47+.75*fresnel)*visibility
        +ring*float3(.075,.12,.173);
}
#endif
