using UnityEngine;

namespace Caspian
{
    public sealed class Car : MonoBehaviour
    {
        public Rigidbody Body { get; private set; }
        public readonly DriveModel Drive = new DriveModel();
        readonly WheelCollider[] tires = new WheelCollider[4];
        readonly Transform[] rims = new Transform[4];
        readonly ParticleSystem[] smoke = new ParticleSystem[2];
        readonly TrailRenderer[] rubber = new TrailRenderer[2];
        public float Pedal, Turn;
        public bool Handbrake, Nitro, Police, WetRoad;
        public float Speed => Vector3.Dot(Body.linearVelocity,transform.forward);
        public float Slide { get; private set; }
        public System.Action Hit;
        Light beacon, stop;
        AudioSource boost;
        bool boosting;
        int sprayStep;
        internal float Wetness { get; private set; }
        readonly float[] roll=new float[4];
        readonly float[] rollRate=new float[4];
        public float AxleTravel(int index) => roll[index];
        public float Steering => tires[2].steerAngle;
        public bool WheelPoseValid()
        {
            for(int i=0;i<4;i++)
            {
                var expected=WheelRotation(i);
                if(Quaternion.Angle(expected,rims[i].rotation)>.5f) return false;
            }
            return true;
        }
        Quaternion WheelRotation(int i)
        {
            float angle=roll[i]+rollRate[i]*Mathf.Clamp(Time.time-Time.fixedTime,0,Time.fixedDeltaTime);
            return transform.rotation*Quaternion.AngleAxis(tires[i].steerAngle,Vector3.up)*Quaternion.AngleAxis(angle,Vector3.right);
        }

        public static Car Create(Harbor harbor, int node, bool police)
        {
            var go = new GameObject(police ? "Interceptor" : "Caspian GT");
            var car = go.AddComponent<Car>();
            car.Police = police;
            go.transform.SetPositionAndRotation(harbor.Node(node)+Vector3.up*.12f,Quaternion.Euler(0,police ? -90 : 90,0));
            car.Setup(harbor);
            return car;
        }

        void Setup(Harbor harbor)
        {
            string id = Police ? "Unit" : "GT";
            harbor.Spawn(id+"0",transform);
            var hull = gameObject.AddComponent<BoxCollider>();
            hull.size = new Vector3(2.08f,.69f,4.68f);
            hull.center = new Vector3(0,.56f,0);
            var cabin = gameObject.AddComponent<BoxCollider>();
            cabin.center = Police ? new Vector3(0,1.32f,-.37f) : new Vector3(0,1.09f,-.16f);
            cabin.size = Police ? new Vector3(1.78f,.90f,2.73f) : new Vector3(1.66f,.56f,2.2f);
            Body = gameObject.AddComponent<Rigidbody>();
            Body.mass = 1370;
            Body.interpolation = RigidbodyInterpolation.Interpolate;
            Body.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
            Body.angularDamping = .48f;
            Body.linearDamping = .035f;
            for (int i=0; i<4; ++i)
            {
                rims[i] = harbor.Spawn(id+(i+1),transform);
                var axle = new GameObject("Suspension "+i).transform;
                axle.SetParent(transform,false);
                axle.localPosition = new Vector3((i%2==0 ? -1 : 1)*DriveModel.Track/2,
                    DriveModel.Radius+.066f,(i<2 ? -1 : 1)*DriveModel.Wheelbase/2);
                var w = tires[i] = axle.gameObject.AddComponent<WheelCollider>();
                w.mass = 25;
                w.radius = DriveModel.Radius;
                w.suspensionDistance = .30f;
                w.suspensionSpring = new JointSpring { spring=39500, damper=4600, targetPosition=.5f };
                w.forceAppPointDistance = .21f;
                w.wheelDampingRate = .65f;
                w.forwardFriction = Curve(.34f,.85f,1.28f);
                w.sidewaysFriction = Curve(.21f,.53f,i<2 ? 1.29f : 1.24f);
                if (i<2 && !Police)
                {
                    smoke[i] = Night.TireMist(axle);
                    rubber[i] = Night.Marks(axle);
                }
            }
            Body.centerOfMass = new Vector3(0,.48f,.09f);
            tires[0].ConfigureVehicleSubsteps(8,5,3);
            if (Police) beacon = Night.LightAt(transform,new Vector3(0,2.08f,0),Color.blue,14,9);
            else
            {
                stop = Night.LightAt(transform,new Vector3(0,.68f,-2.45f),Color.red,1,4);
                gameObject.AddComponent<EngineAudio>();
                var nitro = new GameObject("Nitro audio");
                nitro.transform.SetParent(transform,false);
                boost = nitro.AddComponent<AudioSource>();
                boost.clip = Resources.Load<AudioClip>("Nitro");
                boost.volume = .44f;
            }
            Night.Headlights(transform);
        }

        static WheelFrictionCurve Curve(float peak, float slide, float stiffness)
        {
            return new WheelFrictionCurve { extremumSlip=peak, extremumValue=1,
                asymptoteSlip=slide, asymptoteValue=.76f, stiffness=stiffness };
        }

        void FixedUpdate()
        {
            sprayStep=(sprayStep+1)%5;
            Wetness=Mathf.MoveTowards(Wetness,WetRoad ? 1 : 0,Time.fixedDeltaTime*(WetRoad ? .85f : .48f));
            float grip=DriveModel.Grip(Wetness,Speed);
            float slip = 0;
            Slide = 0;
            for (int i=0; i<2; ++i)
                if (tires[i].GetGroundHit(out var hit))
                {
                    slip = Mathf.Max(slip,Mathf.Abs(hit.forwardSlip));
                    Slide = Mathf.Max(Slide,Mathf.Abs(hit.sidewaysSlip));
                }
            float rpm = (tires[0].rpm+tires[1].rpm)*.5f;
            Drive.Tick(Time.fixedDeltaTime,Speed,rpm,Pedal,Turn,Handbrake,Nitro,slip);
            for (int i=0; i<4; ++i)
            {
                var w = tires[i];
                bool rear = i<2;
                if (!rear) w.steerAngle = Drive.WheelAngle(i==2 ? -1 : 1);
                w.motorTorque = rear ? Drive.Motor : 0;
                float braking = Drive.Brake*(rear ? 1160 : 1760);
                if (w.GetGroundHit(out var contact) && Mathf.Abs(contact.forwardSlip)>.41f && Mathf.Abs(Speed)>4)
                    braking *= .4f;
                w.brakeTorque = rear ? Mathf.Max(Drive.Hand*3650,braking) : braking;
                float side=rear ? Mathf.Lerp(1.29f,.38f,Drive.Hand) : 1.24f;
                float longitudinal=rear ? Mathf.Lerp(1.28f,.58f,Drive.Hand) : 1.28f;
                w.sidewaysFriction=Curve(.21f,.53f,side*grip);
                w.forwardFriction=Curve(.34f,.85f,longitudinal*grip);
                // Integrate each wheel independently. Ground speed anchors the visual
                // phase at speed, while free spin and rear lock follow the drivetrain.
                Vector3 track=transform.rotation*Quaternion.AngleAxis(w.steerAngle,Vector3.up)*Vector3.forward;
                float roadRate=Vector3.Dot(Body.GetPointVelocity(w.transform.position),track)/w.radius*Mathf.Rad2Deg;
                float measured=w.rpm*6;
                float rate=w.isGrounded ? Mathf.Lerp(roadRate,measured,.28f) : measured;
                rollRate[i]=rear ? Mathf.Lerp(rate,measured,Drive.Hand) : rate;
                roll[i]+=rollRate[i]*Time.fixedDeltaTime;
                if (!rear) continue;
                if (Police) continue;
                bool skid = w.isGrounded && Body.linearVelocity.sqrMagnitude>19 &&
                    (Slide>.32f || Drive.Hand>.45f || slip>.52f);
                if (WetRoad && !skid && w.isGrounded && Mathf.Abs(Speed)>6 && sprayStep==0)
                    smoke[i].Emit(1);
                rubber[i].emitting = skid;
                if (skid)
                {
                    rubber[i].transform.position = contact.point + Vector3.up*.045f;
                    smoke[i].Emit(1);
                }
            }
            if (tires[0].isGrounded && tires[1].isGrounded)
            {
                Body.AddForce(-transform.up*(1.14f*Speed*Speed));
                if (Drive.Boost) Body.AddForce(transform.forward*2600);
            }
        }

        void LateUpdate()
        {
            for (int i=0; i<4; ++i)
            {
                tires[i].GetWorldPose(out var p, out _);
                rims[i].SetPositionAndRotation(p,WheelRotation(i));
            }
            if (beacon) beacon.color = Mathf.Sin(Time.time*18)>0 ? Color.red : new Color(.04f,.21f,1);
            if (stop) stop.intensity = Drive.Brake>0 || Handbrake ? 7 : .65f;
            if (boost && Drive.Boost && !boosting) boost.Play();
            boosting = Drive.Boost;
        }

        internal void ResetForRun(Vector3 spawn)
        {
            // Teleport only at round boundaries. Avoid interpolating across the map.
            Body.interpolation=RigidbodyInterpolation.None;
            Body.linearVelocity=Body.angularVelocity=Vector3.zero;
            Body.position=spawn+Vector3.up*.12f;
            Body.rotation=Quaternion.Euler(0,Police ? -90 : 90,0);
            Body.interpolation=RigidbodyInterpolation.Interpolate;
            Drive.Reset();
            Slide=Pedal=Turn=Wetness=0;
            Nitro=Handbrake=boosting=false;
            sprayStep=0;
            if(boost) boost.Stop();
            for(int i=0;i<4;i++)
            {
                var tire=tires[i];
                tire.steerAngle=tire.motorTorque=tire.brakeTorque=tire.rotationSpeed=0;
                roll[i]=rollRate[i]=0;
            }
            if(Police) return;
            for(int i=0;i<2;i++)
            {
                rubber[i].emitting=false;
                rubber[i].Clear();
                smoke[i].Clear();
            }
        }

        public void Recover(Vector3 point, Vector3 direction)
        {
            Body.linearVelocity = Vector3.zero;
            Body.angularVelocity = Vector3.zero;
            Body.position = point + Vector3.up*.24f;
            Body.rotation = Quaternion.LookRotation(direction);
            foreach (var t in rubber) if (t) t.Clear();
        }

        void OnCollisionEnter(Collision collision)
        {
            if (!Police && collision.rigidbody && collision.rigidbody.TryGetComponent<Car>(out var other) && other.Police)
                Hit?.Invoke();
        }
    }
}
