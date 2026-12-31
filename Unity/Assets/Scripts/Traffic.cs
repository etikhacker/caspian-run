using UnityEngine;

namespace Caspian
{
    // Constant-distance paths on the right side of the street. Each circuit uses
    // existing uninterrupted roads, including the row 2 and row 4 bridges.
    internal sealed class Traffic
    {
        sealed class Circuit
        {
            readonly Vector3[] centers;
            readonly float radius, arc, length;
            readonly bool reverse;
            public float Length => length;

            public Circuit(Harbor port,int nw,int se,bool reverse=false)
            {
                this.reverse=reverse;
                float inset=reverse ? -1.62f : 1.62f;
                radius=5-inset;
                arc=radius*Mathf.PI*.5f;
                Vector3 a=port.Node(nw)+new Vector3(5,0,-5);
                Vector3 b=port.Node(se)+new Vector3(-5,0,5);
                centers=new[]{a,new Vector3(b.x,0,a.z),b,new Vector3(a.x,0,b.z)};
                length=2*(b.x-a.x+a.z-b.z)+4*arc;
            }

            public Vector3 Sample(float distance,out Vector3 direction,out float steer)
            {
                float left=Mathf.Repeat(reverse ? -distance : distance,length);
                float sign=reverse ? -1 : 1;
                for(int j=0;j<4;j++)
                {
                    Vector3 start=centers[j],end=centers[(j+1)%4];
                    float line=(end-start).magnitude;
                    Vector3 tangent=(end-start)/line;
                    if(left<line)
                    {
                        steer=0;
                        direction=sign*tangent;
                        return start+left*tangent+radius*Vector3.Cross(tangent,Vector3.up);
                    }
                    left-=line;
                    if(left<arc || j==3)
                    {
                        Vector3 along=Quaternion.AngleAxis(left/radius*Mathf.Rad2Deg,Vector3.up)*tangent;
                        direction=sign*along;
                        steer=sign*Mathf.Atan(2.57f/radius)*Mathf.Rad2Deg;
                        return end+radius*Vector3.Cross(along,Vector3.up);
                    }
                    left-=arc;
                }
                throw new System.InvalidOperationException();
            }
        }

        sealed class Driver
        {
            public readonly Rigidbody Body;
            readonly Transform[] wheels=new Transform[4];
            readonly Circuit circuit;
            readonly float cruise, origin;
            readonly Light tail;
            float distance, speed, roll, steer;
            public float Travel { get; private set; }

            public Driver(Harbor port,Circuit lane,float start,int index)
            {
                circuit=lane;
                distance=origin=start;
                cruise=6.6f+index%4*.59f;
                var t=port.Spawn(new[]{"Taxi","Wagon","Sedan"}[index%3]);
                t.position=lane.Sample(start,out var dir,out _);
                t.rotation=Quaternion.LookRotation(dir);
                var box=t.gameObject.AddComponent<BoxCollider>();
                box.center=new Vector3(0,.76f,0);
                box.size=new Vector3(1.88f,1.37f,4.4f);
                Body=t.gameObject.AddComponent<Rigidbody>();
                Body.isKinematic=true;
                Body.interpolation=RigidbodyInterpolation.Interpolate;
                Body.collisionDetectionMode=CollisionDetectionMode.ContinuousSpeculative;
                for(int i=0;i<4;i++)
                {
                    wheels[i]=port.Spawn("StreetWheel",t);
                    wheels[i].localPosition=new Vector3(i%2==0 ? -.87f : .87f,.352f,i<2 ? -1.285f : 1.285f);
                }
                var light=Night.LightAt(t,new Vector3(0,.74f,2.29f),new Color(.72f,.87f,1),33,15);
                light.type=LightType.Spot;
                light.spotAngle=65;
                light.innerSpotAngle=35;
                light.transform.localRotation=Quaternion.Euler(10,0,0);
                tail=Night.LightAt(t,new Vector3(0,.56f,-2.33f),Color.red,1,4);
            }

            public void Reset()
            {
                distance=origin;
                speed=roll=steer=Travel=0;
                Body.interpolation=RigidbodyInterpolation.None;
                Body.position=circuit.Sample(origin,out var dir,out _);
                Body.rotation=Quaternion.LookRotation(dir);
                Body.interpolation=RigidbodyInterpolation.Interpolate;
                tail.intensity=1;
                foreach(var wheel in wheels) wheel.localRotation=Quaternion.identity;
            }

            public void Tick(float dt,float wetness)
            {
                // Check the swept lane, not the walls and pavements on layer 8.
                float grip=DriveModel.Grip(wetness,speed);
                float gap=2+speed*.43f+speed*speed/(15*grip);
                Vector3 nose=Body.position+Vector3.up*.72f+Body.rotation*Vector3.forward*2.61f;
                bool blocked=Physics.BoxCast(nose,new Vector3(.87f,.5f,.18f),
                    Body.rotation*Vector3.forward,out var hit,Body.rotation,gap,1,QueryTriggerInteraction.Ignore);
                circuit.Sample(distance+4,out _,out float approaching);
                float goal=blocked ? 0 : Mathf.Abs(approaching)>1 ? 4.15f : cruise;
                tail.intensity=blocked || speed>goal+.3f ? 6 : .86f;
                goal*=Mathf.Sqrt(grip);
                speed=Mathf.MoveTowards(speed,goal,dt*grip*(speed>goal ? 9f : 2.8f));
                float ds=Mathf.Min(speed*dt,blocked ? Mathf.Max(0,hit.distance-.18f) : 1);
                distance=Mathf.Repeat(distance+ds,circuit.Length);
                Travel+=ds;
                Vector3 p=circuit.Sample(distance,out var dir,out var angle);
                Body.MovePosition(p);
                Body.MoveRotation(Quaternion.LookRotation(dir));
                roll=Mathf.Repeat(roll+ds/.348f*Mathf.Rad2Deg,360);
                steer=Mathf.MoveTowards(steer,angle,dt*105);
                for(int i=0;i<4;i++) wheels[i].localRotation=Quaternion.Euler(0,i<2 ? 0 : steer,0)*Quaternion.AngleAxis(roll,Vector3.right);
            }
        }

        readonly Driver[] cars=new Driver[10];
        public Transform Lead => cars[0].Body.transform;
        internal bool Clear(Vector3 node)
        {
            foreach(var car in cars)
                if((car.Body.position-node).sqrMagnitude<30.25f) return false;
            return true;
        }
        public Traffic(Harbor port)
        {
            var coast=new Circuit(port,0,48);
            var center=new Circuit(port,8,38);
            var canal=new Circuit(port,18,34,true);
            // Car 2 otherwise starts across the police spawn at bridge 34.
            for(int i=0;i<5;i++) cars[i]=new Driver(port,coast,12+coast.Length*i/5-(i==2 ? 12 : 0),i);
            for(int i=0;i<3;i++) cars[i+5]=new Driver(port,center,19+center.Length*i/3,i+5);
            for(int i=0;i<2;i++) cars[i+8]=new Driver(port,canal,16+canal.Length*i/2,i+8);
        }
        internal void Reset()
        {
            surface=0;
            foreach(var driver in cars) driver.Reset();
        }

        internal bool WetRoad;
        float surface;
        public void Tick(float dt)
        {
            surface=Mathf.MoveTowards(surface,WetRoad ? 1 : 0,dt*(WetRoad ? .85f : .48f));
            foreach(var driver in cars) driver.Tick(dt,surface);
        }
        public int Moving
        {
            get
            {
                int n=0;
                foreach(var d in cars) if(d.Travel>4 && d.Body.GetComponent<BoxCollider>().enabled) ++n;
                return n;
            }
        }
    }
}
