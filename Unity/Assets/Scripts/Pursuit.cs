using UnityEngine;

namespace Caspian
{
    public sealed class Pursuit
    {
        public readonly Car Unit;
        readonly Harbor port;
        int from, to;
        float stalled, reversing, blocked;
        public Pursuit(Harbor map, int start)
        {
            port = map;
            Unit = Car.Create(port,start,true);
            from = start;
            to = map.Roads.Next[start,2];
        }

        public void Follow(int target, float speed, Vector3 player)
        {
            float dt = Time.fixedDeltaTime;
            Vector3 p = Unit.Body.position;
            p.y = 0;
            int near = port.Nearest(p);
            if (near!=from && near!=to)
            {
                from = near;
                to = port.Roads.Route(from,-1,target);
            }
            var a = port.Node(from);
            var b = port.Node(to);
            var fwd = (b-a).normalized;
            float left = Vector3.Dot(b-p,fwd);
            int next = port.Roads.Route(to,from,target);
            var exit = (port.Node(next)-b).normalized;
            bool bend = Vector3.Dot(exit,fwd) < .9f;
            float vision = Mathf.Clamp(4+.28f*Unit.Speed,4,8);
            Vector3 goal = left < vision ? b+exit*(vision-left) : b-fwd*(left-vision);
            if (left < 1.3f || (left<4 && Vector3.Dot(p-b,exit)>1.25f))
            {
                from = to;
                to = next;
            }
            if ((player-p).sqrMagnitude<45) goal = player;
            Vector3 aim = Unit.transform.InverseTransformDirection(goal-p);
            float steer = Mathf.Atan2(2*DriveModel.Wheelbase*aim.x,Mathf.Max(1,aim.sqrMagnitude))*Mathf.Rad2Deg;
            float v = Unit.Speed;
            float desired = bend ? Mathf.Min(speed,Mathf.Sqrt(35+14*Mathf.Max(0,left-5))) : speed;
            desired = Mathf.Min(desired,Mathf.Lerp(speed,5,Mathf.Abs(steer)/29));
            Unit.Turn = Mathf.Clamp(steer*(1+.0048f*v*v)/37,-1,1);
            Unit.Pedal = Mathf.Clamp((desired-v)*.48f,-1,1);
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
                Unit.Recover(port.Node(from),port.Node(to)-port.Node(from));
                blocked = reversing = stalled = 0;
            }
        }
    }
}
