using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering.Universal;

namespace Caspian
{
    // Opt-in acceptance run for the standalone player. Capture only the rendered game.
    public sealed class RoadTest : MonoBehaviour
    {
        public IEnumerator Check(Car car, HarborGame run)
        {
            Application.runInBackground = true;
            var start = car.Body.position;
            var patrol = run.LeadPosition;
            string output = Path.Combine(Application.dataPath,"..",Application.isEditor ? "Builds/EditorTest.png" : "RoadTest.png");
            yield return new WaitForSeconds(.8f);
            bool grounded = true;
            foreach (var wheel in car.GetComponentsInChildren<WheelCollider>()) grounded &= wheel.isGrounded;
            car.Pedal = 1;
            yield return new WaitForSeconds(2.45f);
            float speed = car.Speed;
            float travel = Vector3.Distance(car.Body.position,start);
            yield return new WaitForEndOfFrame();
            var frame = new Texture2D(Screen.width,Screen.height,TextureFormat.RGB24,false);
            frame.ReadPixels(new Rect(0,0,Screen.width,Screen.height),0,0);
            frame.Apply();
            int bright = 0;
            for (int y=0; y<frame.height; y+=16)
                for (int x=0; x<frame.width; x+=16)
                    if (frame.GetPixel(x,y).maxColorComponent>.09f) ++bright;
            bool rendered = bright > frame.width*frame.height/2560;
            File.WriteAllBytes(output,frame.EncodeToPNG());
            Destroy(frame);
            car.Turn = .69f;
            car.Handbrake = true;
            car.Pedal = 0;
            yield return new WaitForSeconds(.32f);
            float lockup = car.Drive.Hand;
            float yaw = Mathf.Abs(Mathf.DeltaAngle(90,car.transform.eulerAngles.y));
            car.Handbrake = false;
            car.Turn = 0;
            yield return new WaitForSeconds(.65f);
            float patrolTravel = Vector3.Distance(patrol,run.LeadPosition);
            float release = car.Drive.Hand;
            // Reset on the original straight after the drift and drive through the first drop.
            car.Recover(start + Vector3.right * 33,Vector3.right);
            float wetGrip=0;
            car.Pedal = 1;
            for (int tick=0;tick<400 && run.Delivered==0;tick++) yield return new WaitForFixedUpdate();
            car.Pedal=0;
            car.Handbrake=true;
            bool boats=run.BoatsUpright;
            bool wet=run.Wet, cabin=false, dry=false;
            bool rims=false;
            for(int shot=1;shot<=7;shot++)
            {
                run.Preview=shot;
                if(shot==4) car.Turn=.27f;
                if(shot==5) car.Turn=0;
                if(shot==6) { wetGrip=car.GetComponentsInChildren<WheelCollider>()[2].sidewaysFriction.stiffness; run.Rain(false); }
                yield return new WaitForSeconds(shot==6 ? 1f : .25f);
                yield return new WaitForEndOfFrame();
                boats &= run.BoatsUpright;
                if(shot==4) cabin=run.DriverView && Mathf.Abs(car.Drive.Steer)>1;
                if(shot==6) dry=!run.Wet && !run.DriverView && car.GetComponentsInChildren<WheelCollider>()[2].sidewaysFriction.stiffness>wetGrip;
                if(shot==7)
                {
                    rims=run.Patrol.WheelPoseValid();
                    for(int j=0;j<4;j++) rims &= Mathf.Abs(run.Patrol.AxleTravel(j))>180;
                }
                var preview=new Texture2D(Screen.width,Screen.height,TextureFormat.RGB24,false);
                preview.ReadPixels(new Rect(0,0,Screen.width,Screen.height),0,0);
                preview.Apply();
                File.WriteAllBytes(Path.Combine(Path.GetDirectoryName(output),"Port-"+shot+".png"),preview.EncodeToPNG());
                Destroy(preview);
            }
            run.Preview=0;
            bool urp = UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline is UniversalRenderPipelineAsset;
            bool ok = run.SpawnsClear && rims && wet && cabin && dry && run.Moving>=7 && boats && rendered && urp && grounded && travel>4 && speed>4 && lockup>.95f && release<.1f && yaw>1 && patrolTravel>4 && run.Delivered==1;
            int delivered=run.Delivered, moving=run.Moving;
            var first=run.Patrol;
            Time.timeScale=0;
            run.ResetRound(false);
            bool reset=Time.timeScale==1 && run.Delivered==0 && run.TimeLeft==90 && run.Health==3 &&
                car.Drive.Hand==0 && car.Drive.Charge==1 && car.Body.linearVelocity.sqrMagnitude<.001f;
            run.ResetRound(true);
            reset &= run.Patrol==first && run.SpawnsClear && run.Moving==0;
            ok &= reset;
            Debug.Log($"RoadTest reset={reset} patrolReused={run.Patrol==first}");
            Debug.Log($"RoadTest ok={ok} URP={urp} rendered={rendered} grounded={grounded} travel={travel} speed={speed} hand={lockup} yaw={yaw} patrol={patrolTravel} cargo={delivered} boatsUpright={boats} traffic={moving} rain={wet} cockpit={cabin} dry={dry} rims={rims} clear={run.SpawnsClear}");
#if UNITY_EDITOR
            UnityEditor.SessionState.SetBool("Caspian.Pass",ok);
            UnityEditor.EditorApplication.isPlaying = false;
#else
            Application.Quit(ok ? 0 : 1);
#endif
        }
    }
}
