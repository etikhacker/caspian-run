Shader "Caspian/Dusk"
{
 SubShader
 {
  Tags { "Queue"="Background" "RenderType"="Background" "RenderPipeline"="UniversalPipeline" "PreviewType"="Skybox" }
  Cull Off ZWrite Off
  Pass
  {
   HLSLPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   struct Output { float4 pos:SV_POSITION; float3 dir:TEXCOORD0; };
   Output vert(float3 p:POSITION) { Output o; o.pos=TransformObjectToHClip(p); o.dir=p; return o; }
   half4 frag(Output i):SV_Target
   {
       float3 d=normalize(i.dir);
       float glow=saturate(dot(d,normalize(float3(.53,.6,-.59))));
       float3 c=lerp(float3(.006,.011,.042),float3(.09,.158,.265),exp(-abs(d.y)*6));
       c+=float3(.47,.65,1)*(.54*pow(glow,36)+3*smoothstep(.99968,.99974,glow));
       return half4(c,1);
   }
   ENDHLSL
  }
 }
}
