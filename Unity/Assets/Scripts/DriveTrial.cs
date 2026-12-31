using System;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Caspian
{
    // Opt-in standalone QA only. Send inputs through the regular vehicle, clock,
    // patrol and scoring systems. No checkpoint assignment or position writes.
    internal sealed class DriveTrial : MonoBehaviour
    {
        static readonly string[] args=Environment.GetCommandLineArgs();
        static bool Soak => Array.IndexOf(args,"-portSoak")>=0;
        public static bool Requested => Soak || Array.IndexOf(args,"-driveTrial")>=0;
        static readonly List<double> samples=new List<double>(48000);
        static double start,last,nextReport;
        static int rounds, wins;
        Car car;
        HarborGame run;
        Harbor map;
        int[] route={14,19,5,4,46,42,7,10,31,34};
        int segment, delivered;
        float top=16f, idle, reverse, lastReport, delay, wheelTurn;
        bool quitting;
        static string Option(string key,string fallback)
        {
            int i=Array.IndexOf(args,key);
            return i>=0 && i+1<args.Length ? args[i+1] : fallback;
        }

        public void Begin(Car player,HarborGame game,Harbor port)
        {
            Application.runInBackground=true;
            car=player; run=game; map=port;
            if(float.TryParse(Option("-trialSpeed","16"),NumberStyles.Float,CultureInfo.InvariantCulture,out var requested))
                top=Mathf.Clamp(requested,10,22);
            delay=float.Parse(Option("-trialDelay","0"),CultureInfo.InvariantCulture);
            if(Option("-trialRoute","")=="north") route=new[]{14,17,3,5,47,42,7,8,29,34};
            if(Option("-trialRoute","")=="west") route=new[]{14,18,4,5,47,42,7,9,30,34};
            if(Option("-trialRoute","")=="east") route=new[]{14,19,5,4,46,42,7,8,29,34};
            if(Option("-trialRoute","")=="inner") route=new[]{14,17,3,5,47,43,8,7,28,34};
            if(Array.IndexOf(args,"-clearTrial")>=0) run.Rain(false);
            if(start==0)
            {
                start=Time.realtimeSinceStartupAsDouble+5;
                nextReport=60;
                Debug.Log($"Trial device={SystemInfo.graphicsDeviceName} {Screen.width}x{Screen.height} cap={Application.targetFrameRate} soak={Soak}");
            }
            Debug.Log($"Trial round {rounds+1} route={string.Join(",",route)} speed={top} wait={delay}");
        }

        void FixedUpdate()
        {
            if(run.Finished || quitting) return;
            if(delay>0){delay-=Time.fixedDeltaTime;car.Pedal=0;return;}
            var a=map.Node(route[segment]);
            var b=map.Node(route[segment+1]);
            bool final=segment+2==route.Length;
            var c=final ? b+(b-a) : map.Node(route[segment+2]);
            var goal=Cornering.Guide(car,a,b,c,top,out var target,out var passed);
            if(passed && !final) segment++;
            car.Turn=Cornering.Input(car,goal);
            car.Pedal=Mathf.Clamp((target-car.Speed)*.64f,-1,1);
            idle=Mathf.Abs(car.Speed)<1.2f ? idle+Time.fixedDeltaTime : 0;
            if(idle>1.1f && reverse<=0){reverse=.82f;idle=0;}
            if(reverse>0)
            {
                reverse-=Time.fixedDeltaTime;
                car.Pedal=-.72f;
                car.Turn=-car.Turn;
            }
            wheelTurn=Mathf.Max(wheelTurn,Mathf.Abs(run.Patrol.Steering));
            if(delivered!=run.Delivered || Time.timeSinceLevelLoad>lastReport+5)
            {
                delivered=run.Delivered;
                lastReport=Time.timeSinceLevelLoad;
                Debug.Log($"Drive t={90-run.TimeLeft:F1} cargo={delivered} HP={run.Health} target={route[segment+1]} p={car.Body.position:F1} v={car.Speed:F1} yaw={car.transform.eulerAngles.y:F0} steer={car.Drive.Steer:F0} policeSteer={wheelTurn:F1}");
            }
        }

        static void Report(double elapsed)
        {
            if(samples.Count<2) return;
            var ms=samples.ToArray();
            Array.Sort(ms);
            double sum=0,worst=0;
            int slow=0,count=Math.Max(1,(int)Math.Ceiling(ms.Length*.01));
            for(int i=0;i<ms.Length;i++)
            {
                sum+=ms[i];
                if(i>=ms.Length-count) worst+=ms[i];
                if(ms[i]>50) slow++;
            }
            Debug.Log(FormattableString.Invariant($"FPS seconds={elapsed:F2} frames={ms.Length} mean={1000*ms.Length/sum:F2} low1={1000*count/worst:F2} p95ms={ms[(int)(ms.Length*.95)]:F2} p99ms={ms[(int)(ms.Length*.99)]:F2} maxms={ms[ms.Length-1]:F2} over50ms={slow} completed={wins} rounds={rounds}"));
        }

        void Update()
        {
            if(quitting) return;
            if(Input.GetKeyDown(KeyCode.Escape)){ Application.Quit(2); return; }
            double now=Time.realtimeSinceStartupAsDouble, elapsed=now-start;
            if(elapsed>=0)
            {
                if(last>0) samples.Add((now-last)*1000);
                last=now;
                if(Soak)
                {
                    run.TrialCamera(((int)(elapsed/20))%3);
                    if(elapsed>=nextReport)
                    {
                        Report(elapsed);
                        nextReport+=60;
                    }
                    if(elapsed>=600) {quitting=true;Application.Quit(0);return;}
                }
            }
            if(!run.Finished) return;
            bool success=run.Delivered==5 && run.Health>0 && run.TimeLeft>0;
            if(success) wins++;
            rounds++;
            Debug.Log($"Trial complete={success} cargo={run.Delivered} hp={run.Health} seconds={90-run.TimeLeft:F2} policeSteer={wheelTurn:F1}");
            quitting=true;
            if(!Soak){ Report(elapsed); Application.Quit(success ? 0 : 1); return; }
            Time.timeScale=1;
            SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        }
    }
}
