using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Caspian
{
    // A small, pre-opaque mirrored view feeds only the asphalt shader. Layers
    // 9 and 10 hold interior geometry and transparent weather / open water.
    internal sealed class Weather
    {
        readonly Camera camera, mirror;
        readonly RenderTexture buffer;
        readonly ParticleSystem rain;
        readonly Material streak;
        readonly Transform target;
        static readonly int Puddle=Shader.PropertyToID("_WetRoad");
        static readonly int Matrix=Shader.PropertyToID("_WetVP");
        static readonly int Wetness=Shader.PropertyToID("_Wetness");
        public bool Raining {get;private set;}
        public bool Ready => rain.particleCount>20 && mirror.enabled && buffer.IsCreated();

        public Weather(Camera main,Transform target)
        {
            camera=main;
            this.target=target;
            mirror=new GameObject("Asphalt reflections").AddComponent<Camera>();
            mirror.depth=main.depth-5;
            mirror.cullingMask=~((1<<9)|(1<<10));
            mirror.nearClipPlane=.12f;
            mirror.farClipPlane=100;
            mirror.clearFlags=CameraClearFlags.SolidColor;
            mirror.backgroundColor=new Color(.16f,.23f,.33f);
            mirror.allowMSAA=false;
            mirror.allowHDR=false;
            var data=mirror.GetUniversalAdditionalCameraData();
            data.renderShadows=false;
            data.renderPostProcessing=false;
            data.requiresColorOption=CameraOverrideOption.Off;
            data.requiresDepthOption=CameraOverrideOption.Off;
            buffer=new RenderTexture(512,288,24,RenderTextureFormat.ARGB32)
                {name="Street mirror",filterMode=FilterMode.Bilinear,wrapMode=TextureWrapMode.Clamp};
            buffer.Create();
            mirror.targetTexture=buffer;
            Shader.SetGlobalTexture(Puddle,buffer);

            var go=new GameObject("Windblown rain");
            go.layer=10;
            rain=go.AddComponent<ParticleSystem>();
            rain.Stop(true,ParticleSystemStopBehavior.StopEmittingAndClear);
            go.transform.rotation=Quaternion.Euler(90,0,7);
            var mainFx=rain.main;
            mainFx.simulationSpace=ParticleSystemSimulationSpace.World;
            mainFx.startSpeed=new ParticleSystem.MinMaxCurve(16,21);
            mainFx.startLifetime=.98f;
            mainFx.startSize=new ParticleSystem.MinMaxCurve(.028f,.047f);
            mainFx.startColor=new Color(.71f,.84f,1,.44f);
            mainFx.maxParticles=4200;
            var shape=rain.shape;
            shape.shapeType=ParticleSystemShapeType.Box;
            shape.scale=new Vector3(35,42,.1f);
            var emit=rain.emission;
            emit.rateOverTime=3600;
            var wind=rain.velocityOverLifetime;
            wind.enabled=true;
            wind.space=ParticleSystemSimulationSpace.World;
            wind.x=2.5f;
            wind.y=0f;
            wind.z=-1.7f;
            var renderer=go.GetComponent<ParticleSystemRenderer>();
            renderer.renderMode=ParticleSystemRenderMode.Stretch;
            renderer.velocityScale=.028f;
            renderer.lengthScale=1;
            renderer.shadowCastingMode=ShadowCastingMode.Off;
            streak=new Material(Resources.Load<Shader>("Mist"));
            streak.SetFloat("_RainDrop",1);
            renderer.sharedMaterial=streak;
            Set(true);
            Sync();
        }

        public void Set(bool enabled)
        {
            Raining=enabled;
            mirror.enabled=enabled;
            Shader.SetGlobalFloat(Wetness,enabled ? 1 : 0);
            RenderSettings.fogDensity=enabled ? .0095f : .005f;
            if(enabled) rain.Play();
            else rain.Stop(true,ParticleSystemStopBehavior.StopEmittingAndClear);
        }

        public void Sync()
        {
            if(!Raining) return;
            var eye=camera.transform;
            var aim=Vector3.ProjectOnPlane(eye.forward,Vector3.up).normalized;
            var p=eye.position+aim*10;
            p.y=Mathf.Max(14,eye.position.y+8);
            rain.transform.position=p;
            mirror.transform.SetPositionAndRotation(Vector3.Reflect(eye.position,Vector3.up),
                Quaternion.LookRotation(Vector3.Reflect(eye.forward,Vector3.up),Vector3.Reflect(eye.up,Vector3.up)));
            mirror.aspect=camera.aspect;
            mirror.fieldOfView=camera.fieldOfView+4;
            Shader.SetGlobalMatrix(Matrix,GL.GetGPUProjectionMatrix(mirror.projectionMatrix,true)*mirror.worldToCameraMatrix);
            Shader.SetGlobalVector("_DriverShelter",new Vector4(target.position.x,target.position.z,eye.position.y,0));
        }

        public void Dispose()
        {
            if(mirror)
            {
                mirror.enabled=false;
                mirror.targetTexture=null;
            }
            Shader.SetGlobalFloat(Wetness,0);
            Shader.SetGlobalTexture(Puddle,null);
            buffer.Release();
            Object.Destroy(buffer);
            Object.Destroy(streak);
        }
    }
}
