using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Caspian
{
    public static class Night
    {
        public static Camera Setup()
        {
            var cam = new GameObject("Chase camera").AddComponent<Camera>();
            cam.tag = "MainCamera";
            cam.gameObject.AddComponent<AudioListener>();
            cam.nearClipPlane = .13f;
            cam.farClipPlane = 380;
            cam.allowHDR = true;
            var data = cam.GetUniversalAdditionalCameraData();
            data.renderPostProcessing = true;
            data.antialiasing = AntialiasingMode.FastApproximateAntialiasing;
            var volume = new GameObject("Harbor grade").AddComponent<Volume>();
            volume.isGlobal = true;
            var profile = ScriptableObject.CreateInstance<VolumeProfile>();
            volume.sharedProfile = profile;
            profile.Add<Tonemapping>().mode.Override(TonemappingMode.ACES);
            var glow = profile.Add<Bloom>();
            glow.intensity.Override(.39f);
            glow.threshold.Override(.93f);
            glow.scatter.Override(.57f);
            var grade = profile.Add<ColorAdjustments>();
            grade.postExposure.Override(.36f);
            grade.contrast.Override(7);
            var moon = new GameObject("Moon").AddComponent<Light>();
            moon.type = LightType.Directional;
            moon.color = new Color(.59f,.76f,1);
            moon.intensity = 1.15f;
            moon.shadows = LightShadows.Soft;
            moon.shadowStrength = .82f;
            moon.transform.rotation = Quaternion.Euler(37,-42,0);
            RenderSettings.sun = moon;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(.42f,.53f,.76f);
            RenderSettings.ambientEquatorColor = new Color(.29f,.33f,.5f);
            RenderSettings.ambientGroundColor = new Color(.16f,.16f,.23f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = new Color(.16f,.245f,.38f);
            RenderSettings.fogDensity = .005f;
            RenderSettings.skybox = new Material(Resources.Load<Shader>("Dusk"));
            var probe = new GameObject("Canal reflections").AddComponent<ReflectionProbe>();
            probe.transform.position = new Vector3(122,5,-78);
            probe.size = new Vector3(310,100,310);
            probe.resolution = 128;
            probe.mode = ReflectionProbeMode.Realtime;
            probe.refreshMode = ReflectionProbeRefreshMode.OnAwake;
            probe.boxProjection = true;
            return cam;
        }

        public static Light LightAt(Transform parent, Vector3 offset, Color color, float power, float range)
        {
            var l = new GameObject("Light").AddComponent<Light>();
            l.transform.SetParent(parent,false);
            l.transform.localPosition = offset;
            l.type = LightType.Point;
            l.range = range;
            l.intensity = power;
            l.color = color;
            return l;
        }

        public static void Lamp(Transform t)
        {
            LightAt(t,new Vector3(0,4.99f,1.378f),new Color(1,.66f,.32f),28,13);
        }

        public static void Headlights(Transform t)
        {
            for (int side=-1; side<=1; side+=2)
            {
                var l = LightAt(t,new Vector3(side*.73f,.72f,2.34f),new Color(.83f,.94f,1),66,23);
                l.type = LightType.Spot;
                l.spotAngle = 58;
                l.innerSpotAngle = 28;
                l.transform.localRotation = Quaternion.Euler(8,side*4,0);
            }
        }

        public static ParticleSystem TireMist(Transform parent)
        {
            var go = new GameObject("Spray");
            go.transform.SetParent(parent,false);
            go.transform.localPosition = new Vector3(0,-.32f,0);
            go.transform.localRotation = Quaternion.Euler(-73,0,0);
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true,ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.startLifetime = .49f;
            main.startSpeed = 1.15f;
            main.startSize = .67f;
            main.startColor = new Color(.56f,.65f,.73f,.16f);
            main.maxParticles = 60;
            var em = ps.emission;
            em.enabled = false;
            var shape = ps.shape;
            shape.enabled = false;
            var fade = ps.colorOverLifetime;
            var gradient = new Gradient();
            gradient.SetKeys(new[]{new GradientColorKey(Color.white,0),new GradientColorKey(Color.white,1)},
                new[]{new GradientAlphaKey(1,0),new GradientAlphaKey(0,1)});
            fade.enabled = true;
            fade.color = gradient;
            go.GetComponent<ParticleSystemRenderer>().sharedMaterial = new Material(Resources.Load<Shader>("Mist"));
            ps.Play();
            return ps;
        }

        public static TrailRenderer Marks(Transform parent)
        {
            var trail = new GameObject("Rubber").AddComponent<TrailRenderer>();
            trail.transform.SetParent(parent,false);
            trail.emitting = false;
            trail.time = 6;
            trail.minVertexDistance = .12f;
            trail.widthMultiplier = .21f;
            trail.startColor = new Color(.01f,.015f,.023f,.84f);
            trail.endColor = new Color(.01f,.015f,.023f,0);
            trail.sharedMaterial = new Material(Resources.Load<Shader>("Mist"));
            trail.sharedMaterial.SetFloat("_Trail",1);
            return trail;
        }
    }
}
