Shader "Caspian/Mist"
{
 Properties { _Trail ("Tire trail", Float) = 0
 _RainDrop ("Rain", Float) = 0 }
 SubShader
 {
  Tags { "Queue"="Transparent" "RenderPipeline"="UniversalPipeline" }
  Blend SrcAlpha OneMinusSrcAlpha
  Cull Off ZWrite Off
  Pass
  {
   HLSLPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   CBUFFER_START(UnityPerMaterial)
   float _Trail;
   float _RainDrop;
   CBUFFER_END
   float4 _DriverShelter;
   struct Output { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; half4 tint:COLOR; };
   Output vert(float3 p:POSITION, float2 uv:TEXCOORD0, half4 c:COLOR)
   { Output o; o.pos=TransformObjectToHClip(p); o.uv=uv; o.tint=c;
     if(_RainDrop>.5)
     {
        float3 world=TransformObjectToWorld(p);
        o.tint.a*=smoothstep(1.65,2.75,length(world.xz-_DriverShelter.xy))*smoothstep(-.2,.18,world.y)
            *smoothstep(1.4,3.4,distance(world,_WorldSpaceCameraPos));
     }
     return o; }
   half4 frag(Output i):SV_Target
   {
       i.tint.a*=1-smoothstep(.12,.5,length((i.uv-.5)*float2(1-_Trail,1)));
       return i.tint;
   }
   ENDHLSL
  }
 }
}
