using System.Collections.Generic;
using UnityEngine;

namespace Caspian
{
    public sealed class HarborGame : MonoBehaviour
    {
        readonly int[] drops = {16,5,46,7,34};
        readonly List<Pursuit> police = new List<Pursuit>();
        readonly Pursuit[] patrolPool=new Pursuit[3];
        readonly Dictionary<(int,Color),GUIStyle> labels=new Dictionary<(int,Color),GUIStyle>();
        Harbor port;
        Waterfront waterfront;
        Cockpit cockpit;
        Weather weather;
        Traffic traffic;
        internal int Moving => traffic.Moving;
        internal bool Wet => weather.Ready;
        internal bool DriverView => cockpit.Ready;
        internal void Rain(bool enabled)
        {
            weather.Set(enabled);
            player.WetRoad=traffic.WetRoad=enabled;
            foreach(var patrol in police) patrol.Unit.WetRoad=enabled;
        }
        internal Car Patrol => police[0].Unit;
        internal bool Finished => ended;
        internal float TimeLeft => remaining;
        internal int Health => health;
        internal void TrialCamera(int index) { view=index; }
        internal bool SpawnsClear { get; private set; }
        void PatrolAt(int node)
        {
            if(police.Count==2)
            {
                foreach(int candidate in new[]{node,6,20,27,34,41,48,5,3})
                {
                    Vector3 pos=port.Node(candidate);
                    if(!traffic.Clear(pos) || (player.Body.position-pos).sqrMagnitude<49 ||
                        police.Exists(p=>(p.Unit.Body.position-pos).sqrMagnitude<36)) continue;
                    node=candidate;
                    break;
                }
            }
            var patrol=patrolPool[police.Count];
            if(patrol==null) patrol=patrolPool[police.Count]=new Pursuit(port,node);
            else patrol.Respawn(node);
            patrol.Unit.WetRoad=player.WetRoad;
            police.Add(patrol);
        }
        internal bool BoatsUpright => waterfront.BoatsUpright();
        internal int Preview { get; set; }
        Car player;
        Transform marker;
        Camera cam;
        int score, health=3, last=14, previous=-1, view;
        internal int Delivered => score;
        internal Vector3 LeadPosition => police[0].Unit.Body.position;
        float remaining=90, immune, yaw, flash;
        bool paused, playing, free, ended, testing;
        Vector3 smooth;
        readonly Color amber = new Color(1,.69f,.21f);
        readonly Color ice = new Color(.28f,.9f,1);

        void Awake()
        {
            Time.fixedDeltaTime = .01f;
            Time.maximumDeltaTime = .12f;
            Application.targetFrameRate = 60;
            port = new Harbor();
            waterfront = new Waterfront(port);
            cam = Night.Setup();
            player = Car.Create(port,14,false);
            player.Hit = Damage;
            traffic = new Traffic(port);
            cockpit = new Cockpit(port,player);
            weather = new Weather(cam,player.transform);
            player.WetRoad=traffic.WetRoad=true;
            marker = port.Spawn("Drop");
            marker.position = port.Node(drops[0]);
            yaw = 90;
            cam.transform.position = player.transform.position+new Vector3(-6,3,0);
            testing = !Application.isEditor && System.Array.IndexOf(System.Environment.GetCommandLineArgs(),"-portSmoke")>=0;
#if UNITY_EDITOR
            testing = UnityEditor.SessionState.GetBool("Caspian.Test",false);
#endif
            if(!Application.isEditor && DriveTrial.Requested)
            {
                testing=true;
                Begin(false);
                gameObject.AddComponent<DriveTrial>().Begin(player,this,port);
                return;
            }
            if (testing)
            {
                Begin(false);
                var test = gameObject.AddComponent<RoadTest>();
                StartCoroutine(test.Check(player,this));
            }
        }

        void Damage()
        {
            if (immune>0 || ended || player.Drive.Boost) return;
            --health;
            immune = 2.7f;
            flash = .35f;
        }

        void Begin(bool practice)
        {
            playing = true;
            free = practice;
            marker.gameObject.SetActive(!free);
            if (free) return;
            SpawnsClear=traffic.Clear(port.Node(6)) && traffic.Clear(port.Node(34)) && traffic.Clear(port.Node(14));
            PatrolAt(6);
            PatrolAt(34);
        }

        // R returns to the menu. The benchmark uses this same reset and starts
        // the next round immediately, keeping the world, camera and GPU resources.
        internal void ResetRound(bool autoStart)
        {
            Time.timeScale=1;
            playing=paused=ended=free=false;
            score=view=Preview=0;
            last=14;
            previous=-1;
            health=3;
            remaining=90;
            immune=flash=0;
            System.Array.Clear(port.Roads.Visits,0,port.Roads.Visits.Length);
            foreach(var patrol in police) patrol.Unit.gameObject.SetActive(false);
            police.Clear();
            traffic.Reset();
            player.ResetForRun(port.Node(last));
            marker.SetPositionAndRotation(port.Node(drops[0]),Quaternion.identity);
            marker.gameObject.SetActive(true);
            Rain(true);
            cockpit.SetView(cam,false);
            smooth=Vector3.zero;
            yaw=90;
            cam.fieldOfView=60;
            cam.transform.position=player.Body.position+new Vector3(-6,3,0);
            cam.transform.LookAt(player.Body.position+Vector3.up*1.25f+Vector3.right*3.2f);
            if(autoStart) Begin(false);
            Physics.SyncTransforms();
        }

        void Update()
        {
            if (testing) return;
            if (Input.GetKeyDown(KeyCode.Escape)) Application.Quit();
            if (Input.GetKeyDown(KeyCode.R))
            {
                ResetRound(false);
                return;
            }
            if (ended) return;
            if (Input.GetKeyDown(KeyCode.V)) Rain(!weather.Raining);
            if (!playing)
            {
                if (Input.GetKeyDown(KeyCode.F)) Begin(true);
                else if (Input.GetKeyDown(KeyCode.Return) || Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow)) Begin(false);
                else return;
            }
            if (Input.GetKeyDown(KeyCode.P))
            {
                paused = !paused;
                Time.timeScale = paused ? 0 : 1;
            }
            if (paused) return;
            if (Input.GetKeyDown(KeyCode.C)) view=(view+1)%3;
            if (Input.GetKeyDown(KeyCode.T) || player.Body.position.y < -3)
            {
                int next = port.Roads.Route(last,-1,free ? 34 : drops[score]);
                player.Recover(port.Node(last),port.Node(next)-port.Node(last));
                immune = 1;
            }
            player.Turn = Axis(KeyCode.D,KeyCode.RightArrow)-Axis(KeyCode.A,KeyCode.LeftArrow);
            player.Pedal = Axis(KeyCode.W,KeyCode.UpArrow)-Axis(KeyCode.S,KeyCode.DownArrow);
            player.Handbrake = Input.GetKey(KeyCode.Space) || Input.GetKey(KeyCode.B);
            player.Nitro = Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
        }

        static int Axis(KeyCode a, KeyCode b) => Input.GetKey(a) || Input.GetKey(b) ? 1 : 0;

        void FixedUpdate()
        {
            if (!playing || ended) return;
            traffic.Tick(Time.fixedDeltaTime);
            Vector3 pos = player.Body.position;
            int nearest = port.Nearest(pos);
            if (last != nearest)
            {
                port.Roads.Learn(last,nearest);
                previous = last;
                last = nearest;
            }
            if (free) return;
            remaining -= Time.fixedDeltaTime;
            immune -= Time.fixedDeltaTime;
            flash -= Time.fixedDeltaTime;
            if (remaining<=0 || health<=0) { Finish(); return; }
            if ((pos-marker.position).sqrMagnitude<12.25f)
            {
                ++score;
                if (score == drops.Length) { Finish(); return; }
                marker.position = port.Node(drops[score]);
                if (score==3) PatrolAt(13);
            }
            for (int i=0; i<police.Count; ++i)
            {
                int target = i==0 ? last : port.Roads.Predict(last,previous);
                if (i==2 && target==last) target=drops[score];
                police[i].Follow(target,11.2f+score*.77f+.6f*i,pos);
            }
        }

        void Finish() { ended = true; Time.timeScale=0; }
        void OnDestroy() { cockpit?.Dispose(); weather?.Dispose(); Time.timeScale=1; }

        void LateUpdate()
        {
            float dt = Time.deltaTime;
            waterfront.Tick(Time.time);
            marker.Rotate(0,56*dt,0);
            if (dt<=0) return;
            UpdateCamera(dt);
            weather.Sync();
        }

        void UpdateCamera(float dt)
        {
            bool driver=Preview>0 ? Preview==4 : view==2;
            bool leaving=cockpit.Active && !driver;
            cockpit.SetView(cam,driver);
            if(driver) return;
            if (testing && Preview>0)
            {
                cam.fieldOfView=58;
                if (Preview==5 || Preview==6)
                {
                    var lead=traffic.Lead;
                    cam.transform.position=lead.TransformPoint(2.6f,1.58f,7.4f);
                    cam.transform.LookAt(lead.position+lead.forward*.9f+Vector3.up*1.18f);
                }
                if (Preview==7)
                {
                    var unit=Patrol.transform;
                    cam.transform.position=unit.TransformPoint(-4.75f,1.85f,.75f);
                    cam.transform.LookAt(unit.position+Vector3.up*.8f);
                }
                if (Preview==1)
                {
                    cam.transform.position=new Vector3(55,5.2f,-17);
                    cam.transform.LookAt(new Vector3(83,.35f,9));
                }
                if (Preview==2)
                {
                    cam.transform.position=new Vector3(111,5,-53);
                    cam.transform.LookAt(new Vector3(123,.5f,-36));
                }
                if (Preview==3)
                {
                    cam.transform.position=new Vector3(30,4,-17);
                    cam.transform.LookAt(new Vector3(49,7,-28));
                }
                return;
            }
            var car = player.transform;
            float speed = player.Body.linearVelocity.magnitude;
            var dest = car.eulerAngles.y;
            if (player.Speed>4)
                dest = Mathf.LerpAngle(dest,Quaternion.LookRotation(player.Body.linearVelocity).eulerAngles.y,.28f);
            yaw = Mathf.LerpAngle(yaw,dest,1-Mathf.Exp(-8*dt));
            Vector3 forward = Quaternion.Euler(0,yaw,0)*Vector3.forward;
            Vector3 focus = car.position+Vector3.up*1.25f;
            Vector3 offset = -forward*(view==0 ? 6.7f : 9)+Vector3.up*(view==0 ? 2.1f : 5.2f);
            if(leaving) { cam.transform.position=focus+offset; smooth=Vector3.zero; }
            Vector3 wanted = Vector3.SmoothDamp(cam.transform.position,focus+offset,ref smooth,.072f);
            Vector3 ray = wanted-focus;
            if (Physics.SphereCast(focus,.23f,ray.normalized,out var hit,ray.magnitude,1<<8))
                wanted = focus+ray.normalized*Mathf.Max(.45f,hit.distance-.12f);
            cam.transform.position=wanted;
            cam.transform.LookAt(focus+forward*3.2f);
            cam.fieldOfView = Mathf.Lerp(cam.fieldOfView,60+Mathf.Min(10,speed*.32f)+(player.Drive.Boost?7:0),dt*5);
        }

        void OnGUI()
        {
            if (!player || Preview>0 || Event.current.type != EventType.Repaint) return;
            float scale = Mathf.Min(Screen.width/1280f,Screen.height/720f);
            GUI.matrix = Matrix4x4.Scale(new Vector3(scale,scale,1));
            float w = Screen.width/scale, h=Screen.height/scale;
            Color panel = new Color(.018f,.044f,.078f,.91f);
            RectFill(28,26,366,85,panel);
            Label(48,38,"CASPIAN   /   RUN",18,ice);
            Label(265,38,weather.Raining ? "V  /  WET" : "V  /  CLEAR",16,amber);
            Label(48,67,free ? "FREE DRIVE" : $"CARGO  {score}/5     {Mathf.CeilToInt(remaining):00}s     HP  {health}",22,Color.white);
            RectFill(w-238,h-137,210,110,panel);
            Label(w-220,h-128,$"{player.Body.linearVelocity.magnitude*3.6f:000} km/h",30,Color.white);
            Label(w-220,h-83,(player.Drive.Gear<0 ? "R" : "D"+player.Drive.Gear)+"   "+
                (player.Handbrake ? "HANDBRAKE" : player.Slide>.32f ? "DRIFT" : "NITRO"),15,amber);
            RectFill(w-220,h-52,172*player.Drive.Charge,6,ice);
            Radar(28,h-194);
            if (flash>0) RectFill(0,0,w,9,Color.red);
            if (!playing || ended || paused)
            {
                float x=w*.5f-300,y=h*.5f-100;
                RectFill(x,y,600,200,panel);
                RectFill(x,y,5,200,amber);
                Label(x+30,y+19,ended ? (score==5 ? "DELIVERED" : "RUN FAILED") : paused ? "PAUSED" : "CASPIAN RUN",42,Color.white);
                if (!ended && !paused) Label(x+483,y+34,"v"+Application.version,18,ice);
                Label(x+30,y+87,ended ? "R   /   Restart" : paused ? "P   /   Resume" : "ENTER   /   Delivery run       F   /   Free drive",21,amber);
                Label(x+30,y+130,"WASD   Drive     SPACE   Handbrake     SHIFT   Nitro",17,Color.white);
                Label(x+30,y+158,"C   Camera    V   Rain    T   Recover    P   Pause    R   Restart",17,ice);
            }
        }

        void Radar(float x,float y)
        {
            RectFill(x,y,210,166,new Color(.018f,.044f,.078f,.85f));
            var road = new Color(.32f,.43f,.53f);
            for (int i=0;i<49;i++)
                for (int d=0;d<2;d++)
                    if (port.Roads.Next[i,d]>=0)
                        RectFill(x+14+i%7*30,y+14+i/7*22.8f,d==0?33:3,d==0?3:26,road);
            if (!free) Dot(marker.position,amber,x,y,12);
            foreach(var p in police) Dot(p.Unit.transform.position,Color.red,x,y,8);
            Dot(player.transform.position,ice,x,y,9);
        }

        static void Dot(Vector3 p, Color c, float x,float y,float r)
        {
            RectFill(x+15+(p.x-10)*1.2f-r/2,y+15-(p.z+17.75f)*1.2f-r/2,r,r,c);
        }

        static void RectFill(float x,float y,float w,float h,Color c)
        {
            GUI.color=c;
            GUI.DrawTexture(new Rect(x,y,w,h),Texture2D.whiteTexture);
            GUI.color=Color.white;
        }

        void Label(float x,float y,string text,int size,Color color)
        {
            if(!labels.TryGetValue((size,color),out var style))
            {
                style=new GUIStyle(GUI.skin.label) { fontSize=size, fontStyle=FontStyle.Bold };
                style.normal.textColor=color;
                labels.Add((size,color),style);
            }
            GUI.Label(new Rect(x,y,620,size+15),text,style);
        }
    }
}
