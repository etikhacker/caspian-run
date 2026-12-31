Shader "Caspian/Mist"
{
 Properties { _Trail ("Tire trail", Float) = 0 }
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
   CBUFFER_END
   struct Output { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; half4 tint:COLOR; };
   Output vert(float3 p:POSITION, float2 uv:TEXCOORD0, half4 c:COLOR)
   { Output o; o.pos=TransformObjectToHClip(p); o.uv=uv; o.tint=c; return o; }
   half4 frag(Output i):SV_Target
   {
       i.tint.a*=1-smoothstep(.12,.5,length((i.uv-.5)*float2(1-_Trail,1)));
       return i.tint;
   }
   ENDHLSL
  }
 }
}
