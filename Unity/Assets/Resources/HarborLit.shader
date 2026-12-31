Shader "Caspian/HarborLit"
{
 Properties { [HideInInspector] _Cull ("Cull", Float) = 0 }
 SubShader
 {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" }
  Pass
  {
   Tags { "LightMode"="UniversalForward" }
   Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile_instancing
   #include_with_pragmas "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Fog.hlsl"
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _ADDITIONAL_LIGHTS
   #pragma multi_compile_fragment _ _CLUSTER_LIGHT_LOOP
   #pragma multi_compile_fragment _ _SHADOWS_SOFT
   #pragma multi_compile_fragment _ _REFLECTION_PROBE_BOX_PROJECTION
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   struct Vertex { float4 p:POSITION; float3 n:NORMAL; float4 c:COLOR; UNITY_VERTEX_INPUT_INSTANCE_ID };
   struct Varyings { float4 pos:SV_POSITION; float3 world:TEXCOORD0; float3 normal:TEXCOORD1; float4 tint:COLOR;  };
   float hash21(float2 p)
   {
       float3 q = frac(p.xyx * float3(.1031,.11369,.13787));
       q += dot(q,q.yzx+19.19);
       return frac((q.x+q.y)*q.z);
   }
   float noise2d(float2 p)
   {
       float2 a=floor(p), u=frac(p);
       u=u*u*(3-2*u);
       return lerp(lerp(hash21(a),hash21(a+float2(1,0)),u.x),
          lerp(hash21(a+float2(0,1)),hash21(a+1),u.x),u.y);
   }
   Varyings Vert(Vertex v)
   {
       UNITY_SETUP_INSTANCE_ID(v);
       Varyings o;
       float3 p=TransformObjectToWorld(v.p.xyz);
       o.normal=TransformObjectToWorldNormal(v.n);
       if (round(v.c.a*255)==2)
       {
           float3 waves=p.x*float3(.63,1.27,-1.51)+p.z*float3(-.94,.52,-2.24)+_Time.y*float3(1.2,-1.86,2.9);
           float3 amp=float3(.119,.063,.029);
           p.y+=dot(sin(waves),amp);
           float3 slope=cos(waves)*amp;
           o.normal=float3(-dot(slope,float3(.63,1.27,-1.51)),1,-dot(slope,float3(-.94,.52,-2.24)));
       }
       o.world=p;
       o.pos=TransformWorldToHClip(p);
       o.tint=v.c;
       return o;
   }
   half4 Frag(Varyings i):SV_Target
   {
       float3 p=i.world, v=GetWorldSpaceNormalizeViewDir(p);
       float3 n=normalize(i.normal);
       if(dot(n,v)<0) n=-n;
       int k=(int)round(i.tint.a*255);
       SurfaceData s=(SurfaceData)0;
       s.albedo=SRGBToLinear(i.tint.rgb);
       s.occlusion=1;
       s.alpha=1;
       s.smoothness=.32;
       if (k==1 || k==9) s.emission=s.albedo*(k==1?3.8:1.4);
       if (k==5 || k==6) s.emission=s.albedo*(4+3.9*sin(_Time.y*18+k*3.14159));
       if (k==3 || k==4 || k==8 || k==12)
       {
           s.metallic=k==3?.47:.62;
           s.smoothness=k==8?.42:(k==3?.84:.92);
           s.emission=s.albedo*(k==12?.6:.09);
       }
       if (k==11 || k==7)
       {
           float2 uv=k==7?p.xz:float2(p.x+p.z,p.y);
           float wet=smoothstep(.34,.72,noise2d(uv*.43)+.14*noise2d(uv*2.6));
           float grain=noise2d(uv*37);
           float2 slope=float2(grain,noise2d(uv*37+1.71))-.5;
           n=normalize(n+float3(slope.x,0,slope.y)*(.17-.14*wet));
           s.albedo*=.83+grain*.28-wet*.19;
           s.smoothness=k==7?.43+.47*wet:.48;
           s.metallic=k==7?.12:.32;
           s.occlusion=k==7?.92:lerp(.54,1,saturate(p.y*.65));
       }
       if (k==2)
       {
           float2 uv=p.xz*float2(2.7,6.6)+float2(.5,-1.1)*_Time.y;
           float2 ripple=float2(noise2d(uv),noise2d(uv*.81+2))-.5;
           n=normalize(n+float3(ripple.x,0,ripple.y)*.18);
           float fresnel=pow(1-saturate(dot(n,v)),4);
           s.albedo=lerp(float3(.004,.061,.092),float3(.05,.19,.24),fresnel);
           s.smoothness=.91;
           s.metallic=.29;
           float bank=min(abs(p.x-115),abs(p.x-130));
           float strip=1-smoothstep(0,3,bank+2*ripple.x);
           float mask=step(-136,p.z)*step(p.z,-10);
           float3 tint=p.x<122.5?float3(.03,.65,1):float3(1,.32,.06);
           s.emission=mask*(strip*tint*pow(saturate(.47+ripple.y-n.z),3)*2+
               (1-smoothstep(.05,.52,bank))*(.2+ripple.y*.39)) + fresnel*float3(.035,.092,.16);
       }
       InputData d=(InputData)0;
       d.positionWS=p;
       d.positionCS=i.pos;
       d.preExposureMultiplier=GetPreExposureMultiplier();
       d.normalWS=n;
       d.viewDirectionWS=v;
       d.shadowCoord=TransformWorldToShadowCoord(p,false);
       d.bakedGI=EvaluateAmbientProbe(n);
       d.normalizedScreenSpaceUV=GetNormalizedScreenSpaceUV(i.pos);
       d.shadowMask=half4(1,1,1,1);
       half4 col=UniversalFragmentPBR(d,s,false,true,false,false,true,false,true);
       col.rgb=ClampExposed(d.preExposureMultiplier*BlendDistanceFog(col.rgb,i.pos));
       return col;
   }
   ENDHLSL
  }
  UsePass "Universal Render Pipeline/Lit/ShadowCaster"
  UsePass "Universal Render Pipeline/Lit/DepthOnly"
 }
}
