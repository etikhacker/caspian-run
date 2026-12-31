Shader "Caspian/Windscreen"
{
 SubShader
 {
  Tags { "Queue"="Transparent+10" "RenderPipeline"="UniversalPipeline" }
  Blend SrcAlpha OneMinusSrcAlpha
  Cull Off ZWrite Off
  Pass
  {
   HLSLPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   float _Wetness;
   struct Interpolator { float4 screen:SV_POSITION; float2 glass:TEXCOORD0; };
   Interpolator vert(float3 vertex:POSITION)
   {
       Interpolator o;
       o.screen=TransformObjectToHClip(vertex);
       o.glass=vertex.xy;
       return o;
   }
   float randomCell(float2 p)
   {
       float3 q=frac(p.xyx*float3(.1249,.1537,.1187));
       q+=dot(q,q.yzx+17.13);
       return frac(q.x*q.z+q.y);
   }
   half4 frag(Interpolator i):SV_Target
   {
       clip(_Wetness-.5);
       float phase=frac(_Time.y*.64);
       float cycle=sin(3.14159265*saturate(phase/.61));
       float angle=.025+1.87*cycle*cycle;
       float2 v=i.glass-float2(-.252,-.234);
       v.x-=.687*clamp(floor((v.x+.198)/.687),0.,1.);
       float r=length(v);
       float theta=atan2(v.y,v.x);
       float transverse=abs(dot(float2(-sin(angle),cos(angle)),v));
       float along=dot(float2(cos(angle),sin(angle)),v);
       if(transverse<.006 && along>0 && along<.535)
           return half4((transverse>.004 ? float3(.087,.125,.163) : float3(.006,.01,.02)),.96);
       // Last crossing of this point by the outgoing or returning blade.
       float crossTime=.61*asin(sqrt(saturate((theta-.025)/1.87)))/3.14159265;
       float age=min(frac(phase-crossTime),frac(phase-(.61-crossTime)));
       float swept=step(.025,theta)*step(theta,1.895)*step(.04,r)*step(r,.535);
       float2 cell=i.glass*float2(35,41);
       float seed=randomCell(floor(cell));
       float growth=frac(seed*14+_Time.y*(.22+.31*seed));
       float2 local=frac(cell)-.5+.51*(float2(frac(seed*31),frac(seed*59))-.5);
       local.y+=.14*growth*growth;
       float size=.038+.125*frac(seed*15);
       float d=length(local*float2(1,.86))/size;
       float visibility=lerp(1,smoothstep(.06,.67,age),swept)*smoothstep(0,.15,growth)*(1-smoothstep(.82,1,growth));
       float edge=smoothstep(.44,.84,d)*(1-smoothstep(.87,1.15,d));
       float glint=1-smoothstep(.02,.39,length(local/size-float2(-.29,.46)));
       float alpha=(edge*.24+glint*.86+.08*(1-smoothstep(.1,.9,d)))*visibility;
       return half4(lerp(float3(.04,.12,.19),float3(.57,.85,1),saturate(.4-local.y/size+glint)),alpha);
   }
   ENDHLSL
  }
 }
}
