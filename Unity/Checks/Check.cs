using System;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using Caspian;

class Check
{
    static void Require(bool ok, string label)
    {
        if (!ok) throw new InvalidDataException(label);
    }
    static void Main()
    {
        using (var r = new BinaryReader(new GZipStream(File.OpenRead("Assets/Resources/Harbor.bytes"),CompressionMode.Decompress)))
        {
            var map = new RoadMap(r);
            int bridges = 0;
            for (int n=0;n<49;n++)
            {
                Require(map.Nearest(map.X[n],map.Z[n])==n,"nearest");
                if (n%7==4 && map.Next[n,0]>=0) bridges++;
                for (int d=0; d<4; d++)
                {
                    int j = map.Next[n,d];
                    if (j>=0) Require(map.Next[j,(d+2)%4]==n,"edge");
                }
                for (int target=0; target<49; ++target)
                {
                    if(n==target) continue;
                    int next=map.Route(n,-1,target);
                    Require(map.Distance[next,target]<map.Distance[n,target],"routing");
                }
            }
            Require(bridges==4 && map.Distance[11,12]==63,"canal");
            map.Learn(11,12);
            Require(map.Predict(11,10)==11,"no phantom road");
            map.Learn(14,15);
            Require(map.Predict(14,21)==15,"learning");
            int count=r.ReadInt32();
            var keys=new HashSet<string>();
            int vertices=0;
            for(int k=0;k<count;k++)
            {
                string name=RoadMap.Label(r);
                Require(keys.Add(name),"name");
                int copies=r.ReadInt32();
                Require(copies>0,"empty instances");
                r.ReadBytes(copies*16);
                int size=r.ReadInt32();
                if(name=="Cabin" || name=="Steering" || name=="StreetWheel") Require(size>1000,"Blender detail "+name);
                Require(size>0 && size%3==0,"triangles");
                vertices+=size;
                bool wheel=name.Length<=5 && (name.StartsWith("GT")||name.StartsWith("Unit")) && !name.EndsWith("0");
                for(int i=0;i<size;i++)
                {
                    float x=r.ReadSingle(),y=r.ReadSingle(),z=r.ReadSingle();
                    if(wheel) Require(Math.Abs(x)<.3 && y*y+z*z<.18,"wheel pivot "+name);
                    for(int axis=0;axis<3;axis++) Require(!float.IsNaN(r.ReadSingle()),"normal");
                    r.ReadByte(); r.ReadByte(); r.ReadByte();
                    Require(r.ReadByte()<=12,"material");
                }
            }
            Require(keys.IsSupersetOf(new[]{"Cabin","Steering","Taxi","Wagon","Sedan","StreetWheel"}),"night assets");
            Require(r.BaseStream.ReadByte()==-1 && count==24,"mesh pack");
            Console.WriteLine("OK: 49 junctions, 4 bridges, route learning, {0} meshes, {1} vertices",count,vertices);
        }
        Require(DriveModel.Grip(0,30)==1 && DriveModel.Grip(1,30)<DriveModel.Grip(1,4)
            && DriveModel.Grip(1,4)<DriveModel.Grip(.4f,4) && DriveModel.Grip(1,-30)==DriveModel.Grip(1,30),"wet traction");
        var d1=new DriveModel();
        var d2=new DriveModel();
        for(int i=0; i<70; ++i)
        {
            d1.Tick(.01f,4,100,1,1,false,false,0);
            d2.Tick(.01f,25,600,1,1,false,false,0);
        }
        Require(d1.Steer>d2.Steer && d1.WheelAngle(1)>d1.WheelAngle(-1),"steering");
        Require(d2.Gear>1 && d1.Motor>0,"drivetrain");
        d1.Tick(.01f,6,110,-1,0,false,false,0);
        Require(d1.Motor==0 && d1.Brake>0,"brake");
        for(int i=0;i<20;++i)d1.Tick(.01f,10,100,1,0,true,false,0);
        Require(d1.Motor==0 && d1.Hand==1,"handbrake");
        d1.Tick(.01f,9,100,0,0,false,false,0);
        Require(d1.Hand<1 && d1.Hand>.9,"release");
        for(int i=0;i<75;++i)d1.Tick(.01f,-2,-50,-1,-1,false,false,0);
        Require(d1.Gear==-1 && d1.Motor<0 && d1.WheelAngle(-1)<d1.WheelAngle(1),"reverse");
        d2.Tick(.01f,25,600,1,1,false,true,0);
        Require(d2.Boost && d2.Charge<1,"boost before reset");
        foreach (var used in new[]{d1,d2})
        {
            used.Reset();
            Require(used.Gear==1 && used.Charge==1 && !used.Boost && used.Motor==0 &&
                used.Steer==0 && used.Hand==0 && used.Rpm==0 && used.Brake==0,"round reset");
            var fresh=new DriveModel();
            for(int tick=0;tick<25;++tick)
            {
                used.Tick(.01f,4,100,1,1,false,false,0);
                fresh.Tick(.01f,4,100,1,1,false,false,0);
                Require(used.Motor==fresh.Motor && used.Gear==fresh.Gear && used.Steer==fresh.Steer,
                    "stale transmission or throttle");
            }
        }
        Console.WriteLine("OK: steering, gears, braking, handbrake, recovery, reverse, round reset");
    }
}
