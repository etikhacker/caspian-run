using UnityEngine;
using UnityEngine.Rendering;

namespace Caspian
{
    internal sealed class Cockpit
    {
        readonly Car player;
        readonly Material glass;
        readonly Mesh windscreen, led;
        readonly Transform dash, wheel, tach, speedometer;
        readonly MeshRenderer[] exterior;
        readonly Transform[] digits=new Transform[21];
        readonly int[] mask={63,6,91,79,102,109,125,7,127,111};
        int previous=-1;
        public bool Active => dash.gameObject.activeSelf;
        public bool Ready => Active && wheel.gameObject.activeInHierarchy && previous>=0 &&
            !exterior[0].enabled && Mathf.Abs(Mathf.DeltaAngle(wheel.localEulerAngles.z,-player.Drive.Steer*6))<1;

        public Cockpit(Harbor port,Car car)
        {
            player=car;
            exterior=car.GetComponentsInChildren<MeshRenderer>();
            dash=port.Spawn("Cabin",car.transform);
            dash.localPosition=new Vector3(-.356f,1.325f,-.457f);
            wheel=port.Spawn("Steering",dash);
            wheel.localPosition=new Vector3(0,-.397f,.54f);
            wheel.localScale=Vector3.one*.925f;
            var pane=new GameObject("Laminated windscreen");
            pane.transform.SetParent(dash,false);
            windscreen=new Mesh { name="Rain glass" };
            windscreen.vertices=new[]{new Vector3(-.638f,-.247f,.94f),new Vector3(1.338f,-.247f,.94f),
                new Vector3(1.124f,.36f,.274f),new Vector3(-.444f,.36f,.274f)};
            windscreen.triangles=new[]{0,1,2,0,2,3};
            pane.AddComponent<MeshFilter>().sharedMesh=windscreen;
            glass=new Material(Resources.Load<Shader>("Windscreen"));
            pane.AddComponent<MeshRenderer>().sharedMaterial=glass;
            var material=dash.GetComponent<Renderer>().sharedMaterial;
            led=new Mesh {name="Instrument LED"};
            led.vertices=new[]{new Vector3(0,-.5f,0),new Vector3(1,-.5f,0),new Vector3(1,.5f,0),new Vector3(0,.5f,0)};
            led.triangles=new[]{0,2,1,0,3,2};
            led.RecalculateNormals();
            Transform Indicator(Transform parent,float x,float y,float z,float width,float height,float angle)
            {
                var go=new GameObject("Indicator");
                go.transform.SetParent(parent,false);
                go.transform.localPosition=new Vector3(x,y,z);
                go.transform.localScale=new Vector3(width,height,1);
                go.transform.localRotation=Quaternion.Euler(0,0,angle);
                go.AddComponent<MeshFilter>().sharedMesh=led;
                go.AddComponent<MeshRenderer>().sharedMaterial=material;
                return go.transform;
            }
            var color=new Color32(255,115,26,1);
            led.colors32=new[]{color,color,color,color};
            tach=Indicator(dash,-.149f,-.235f,.671f,.057f,.0038f,0);
            speedometer=Indicator(dash,.149f,-.235f,.671f,.057f,.0038f,0);
            for(int i=0;i<3;i++)
            {
                float x=(i-1)*.034f-.011f;
                for(int j=0;j<7;j++)
                {
                    bool vertical=j!=0 && j!=3 && j!=6;
                    float a=x+(j==1 || j==2 ? .022f : 0);
                    float b=-.215f+(j==0 || j==1 || j==5 ? .028f : j==3 ? -.028f : 0);
                    digits[i*7+j]=Indicator(dash,a,b,.682f,vertical ? .026f : .022f,.004f,vertical ? -90 : 0);
                }
            }
            foreach(var renderer in dash.GetComponentsInChildren<MeshRenderer>())
            {
                renderer.shadowCastingMode=ShadowCastingMode.Off;
                renderer.gameObject.layer=9;
            }
            dash.gameObject.SetActive(false);
        }

        public void Dispose()
        {
            Object.Destroy(led);
            Object.Destroy(windscreen);
            Object.Destroy(glass);
        }

        public void SetView(Camera camera,bool active)
        {
            if(Active!=active)
            {
                dash.gameObject.SetActive(active);
                foreach(var part in exterior) part.enabled=!active;
                camera.nearClipPlane=active ? .045f : .13f;
            }
            if(!active) return;
            camera.transform.SetPositionAndRotation(dash.position,dash.rotation*Quaternion.Euler(4.5f,0,0));
            camera.fieldOfView=67;
            float speed=player.Body.linearVelocity.magnitude*3.6f;
            wheel.localRotation=Quaternion.Euler(0,0,-player.Drive.Steer*6);
            tach.localRotation=Quaternion.Euler(0,0,215-250*Mathf.Clamp01(player.Drive.Rpm/7800));
            speedometer.localRotation=Quaternion.Euler(0,0,215-250*Mathf.Clamp01(speed/240));
            int value=Mathf.Min(999,Mathf.RoundToInt(speed));
            if(value==previous) return;
            previous=value;
            for(int i=2;i>=0;--i)
            {
                int bits=mask[value%10];
                for(int j=0;j<7;j++) digits[i*7+j].gameObject.SetActive((bits & (1<<j))!=0);
                value/=10;
            }
        }
    }
}
