using UnityEngine;

namespace Caspian
{
    // Look ahead on a tangent-continuous road centreline instead of steering
    // directly at the intersection and changing heading at its centre.
    static class Cornering
    {
        public static Vector3 Guide(Car car,Vector3 a,Vector3 b,Vector3 c,float top,out float speed,out bool passed)
        {
            Vector3 p=car.Body.position-car.transform.forward*(DriveModel.Wheelbase*.5f);
            p.y=0;
            var entry=(b-a).normalized;
            var exit=(c-b).normalized;
            float remaining=Vector3.Dot(b-p,entry);
            float after=Vector3.Dot(p-b,exit);
            float v=Mathf.Abs(car.Speed);
            float look=Mathf.Clamp(3.65f+v*.205f,4,7.65f);
            float grip=DriveModel.Grip(car.Wetness,v);
            bool bend=Mathf.Abs(Vector3.Dot(entry,exit))<.4f;
            const float r=6.65f;
            float arc=r*Mathf.PI*.5f;
            if(!bend)
            {
                speed=top;
                passed=remaining<.5f;
                return b+entry*(look-remaining);
            }
            Vector3 center=b+(exit-entry)*r;
            Vector3 towards=p-center;
            float angle=Mathf.Clamp(Mathf.Atan2(Vector3.Dot(towards,entry),-Vector3.Dot(towards,exit)),0,Mathf.PI*.5f);
            float progress=remaining>r ? r-remaining : angle*r;
            passed=after>r-.75f || (angle>1.39f && remaining<1.65f);
            float cornerSpeed=6.65f*Mathf.Sqrt(grip);
            float brakeRoom=Mathf.Max(0,-progress-1.6f);
            speed=Mathf.Min(top,Mathf.Sqrt(cornerSpeed*cornerSpeed+11.8f*grip*brakeRoom));
            if(progress>arc-2) speed=Mathf.Min(top,cornerSpeed+3);
            float ahead=progress+look;
            if(ahead<0) return b+entry*(ahead-r);
            if(ahead>arc) return b+exit*(ahead-arc+r);
            return center+r*(Mathf.Sin(ahead/r)*entry-Mathf.Cos(ahead/r)*exit);
        }

        public static float Input(Car car,Vector3 goal)
        {
            Vector3 aim=car.transform.InverseTransformPoint(goal)+Vector3.forward*(DriveModel.Wheelbase*.5f);
            float deg=Mathf.Atan2(2*DriveModel.Wheelbase*aim.x,Mathf.Max(1,aim.x*aim.x+aim.z*aim.z))*Mathf.Rad2Deg;
            return Mathf.Clamp(deg*(1+.0048f*car.Speed*car.Speed)/37,-1,1);
        }
    }
}
