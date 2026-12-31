using UnityEngine;

namespace Caspian
{
    public sealed class Waterfront
    {
        readonly Harbor port;
        readonly Transform[] launches = new Transform[4];
        readonly Vector4[] wakes = new Vector4[4];
        static readonly int WakeId = Shader.PropertyToID("_CaspianLaunch");
        static readonly Vector2[] corners = {
            new Vector2(70,53), new Vector2(70,-53), new Vector2(-70,-53), new Vector2(-70,53)
        };
        const float Radius=32, Arc=Radius*Mathf.PI*.5f, Loop=492+4*Arc;

        public Waterfront(Harbor harbor)
        {
            port=harbor;
            for (int i=0;i<launches.Length;i++) launches[i]=harbor.Spawn("Launch");
            Tick(0);
        }

        // Arc-length parametrization keeps hull speed constant around all four bends.
        static Vector2 Course(float metres, out Vector2 heading)
        {
            float remaining=Mathf.Repeat(metres,Loop);
            for (int j=0;j<4;j++)
            {
                Vector2 end=corners[j], start=corners[(j+3)%4];
                float length=(end-start).magnitude;
                heading=(end-start)/length;
                if (remaining<length)
                    return start+remaining*heading+Radius*new Vector2(-heading.y,heading.x);
                remaining-=length;
                if (remaining<Arc || j==3)
                {
                    float a=(1-j)*Mathf.PI*.5f-remaining/Radius;
                    var normal=new Vector2(Mathf.Cos(a),Mathf.Sin(a));
                    heading=new Vector2(normal.y,-normal.x);
                    return end+Radius*normal;
                }
                remaining-=Arc;
            }
            throw new System.InvalidOperationException();
        }

        // Wave coefficients match Swell in Waterfront.hlsl.
        static float Height(Vector2 p,float t,bool open)
        {
            return -1.31f+
                (open ? .227f : .07f)*Mathf.Sin(.38f*p.x-.57f*p.y+1.27f*t)+
                (open ? .13f : .067f)*Mathf.Sin(-.75f*p.x-.26f*p.y+1.71f*t)+
                (open ? .064f : .051f)*Mathf.Sin(1.23f*p.x+.69f*p.y-2.14f*t)+
                (open ? .028f : .024f)*Mathf.Sin(-1.51f*p.x+2.24f*p.y+2.92f*t);
        }

        static void Float(Transform boat,Vector2 p,Vector2 dir,float time,bool open)
        {
            Vector2 side = new Vector2(-dir.y,dir.x);
            float bow=Height(p+dir*1.65f,time,open), stern=Height(p-dir*1.65f,time,open);
            float roll=(Height(p+side,time,open)-Height(p-side,time,open))*.5f;
            var forward = new Vector3(dir.x,(bow-stern)/3.3f,dir.y);
            var lateral = new Vector3(side.x,roll,side.y);
            var up=Vector3.Cross(lateral,forward).normalized;
            float surface=(bow+stern+Height(p,time,open)*2)*.25f;
            // Launch mesh faces local -Z after coordinate conversion.
            boat.SetPositionAndRotation(new Vector3(p.x,surface,p.y),Quaternion.LookRotation(-forward,up));
        }

        public void Tick(float t)
        {
            for (int i=0;i<launches.Length;i++)
            {
                Vector2 p=new Vector2(85,-74.75f)+Course(21+i*Loop/4+5.3f*t,out Vector2 direction);
                Float(launches[i],p,direction,t,true);
                wakes[i]=new Vector4(p.x,p.y,direction.x,direction.y);
            }
            Shader.SetGlobalVectorArray(WakeId,wakes);
            foreach (var boat in port.Boats)
            {
                Vector3 p=boat.position;
                Float(boat,new Vector2(p.x,p.z),p.x<122?Vector2.down:Vector2.up,t,false);
            }
        }

        internal bool BoatsUpright()
        {
            if (port.Boats.Count!=3) return false;
            foreach (Transform boat in launches) if (!(boat.up.y>.8f)) return false;
            foreach (Transform boat in port.Boats) if (!(boat.up.y>.8f)) return false;
            return true;
        }

        public static void Steam(Transform parent)
        {
            var stack=new GameObject("Roof vent").transform;
            stack.SetParent(parent,false);
            stack.localPosition=new Vector3(3.48f,10.26f,0);
            stack.localRotation=Quaternion.LookRotation(new Vector3(.44f,1,.16f));
            var ps=stack.gameObject.AddComponent<ParticleSystem>();
            ps.Stop(true,ParticleSystemStopBehavior.StopEmittingAndClear);
            var main=ps.main;
            main.simulationSpace=ParticleSystemSimulationSpace.World;
            main.startSpeed=new ParticleSystem.MinMaxCurve(1.1f,1.9f);
            main.startSize=new ParticleSystem.MinMaxCurve(.72f,1.26f);
            main.startLifetime=4.2f;
            main.maxParticles=36;
            main.startColor=new Color(.64f,.76f,.95f,.19f);
            var em=ps.emission;
            em.rateOverTime=7;
            var shape=ps.shape;
            shape.shapeType=ParticleSystemShapeType.Cone;
            shape.angle=8;
            shape.radius=.4f;
            var size=ps.sizeOverLifetime;
            size.enabled=true;
            size.size=new ParticleSystem.MinMaxCurve(1,AnimationCurve.Linear(0,.7f,1,4.1f));
            var fade=ps.colorOverLifetime;
            var gradient=new Gradient();
            gradient.SetKeys(new[]{new GradientColorKey(Color.white,0),new GradientColorKey(Color.white,1)},
                new[]{new GradientAlphaKey(0,0),new GradientAlphaKey(1,.14f),new GradientAlphaKey(0,1)});
            fade.enabled=true;
            fade.color=gradient;
            ps.GetComponent<ParticleSystemRenderer>().sharedMaterial=new Material(Resources.Load<Shader>("Mist"));
            ps.Play();
        }
    }
}
