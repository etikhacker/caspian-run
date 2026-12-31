using UnityEngine;

namespace Caspian
{
    public sealed class Pursuit
    {
        public readonly Car Unit;
        readonly Harbor port;
        int from, to, committed=-1;
        float stalled, reversing, blocked;
        public Pursuit(Harbor map, int start)
        {
            port = map;
            Unit = Car.Create(port,start,true);
            ResetRoute(start);
        }

        internal void Respawn(int start)
        {
            Unit.gameObject.SetActive(true);
            Unit.ResetForRun(port.Node(start));
            ResetRoute(start);
        }

        void ResetRoute(int start)
        {
            committed=-1;
            stalled=reversing=blocked=0;
            from = start;
            to = port.Roads.Next[start,2];
        }

        public void Follow(int target, float speed, Vector3 player)
        {
            float dt = Time.fixedDeltaTime;
            Vector3 p = Unit.Body.position;
            p.y = 0;
            var a=port.Node(from);
            var b=port.Node(to);
            if(committed<0 && (p-b).sqrMagnitude<17*17)
                committed=port.Roads.Route(to,from,target);
            int next=committed>=0 ? committed : port.Roads.Route(to,from,target);
            Vector3 goal=Cornering.Guide(Unit,a,b,port.Node(next),speed,out float desired,out bool passed);
            if(passed)
            {
                from=to;
                to=next;
                committed=-1;
            }
            if ((player-p).sqrMagnitude<35 && Vector3.Dot(player-p,Unit.transform.forward)>1.5f)
                goal=Vector3.Lerp(goal,player,.65f);
            Vector3 aim=Unit.transform.InverseTransformPoint(goal);
            float v=Unit.Speed;
            Unit.Turn=Cornering.Input(Unit,goal);
            Unit.Pedal=Mathf.Clamp((desired-v)*.56f,-1,1);
            if (Mathf.Abs(v)<1.4f || aim.z < -1)
            {
                blocked += dt;
                stalled += dt;
            }
            else if (reversing<=0) { blocked = 0; stalled = 0; }
            if (stalled>1.1f && reversing<=0) { reversing=1; stalled=0; }
            if (reversing>0)
            {
                reversing -= dt;
                Unit.Pedal = -.55f;
                Unit.Turn = aim.x>=0 ? -1 : 1;
            }
            if ((blocked>5 || Unit.transform.up.y<.3f) && (player-a).sqrMagnitude>100)
            {
                from=port.Nearest(p);
                to=port.Roads.Route(from,-1,target);
                committed=-1;
                Unit.Recover(port.Node(from),port.Node(to)-port.Node(from));
                blocked = reversing = stalled = 0;
            }
        }
    }
}
