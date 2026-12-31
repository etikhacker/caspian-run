using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using UnityEngine;
using UnityEngine.Rendering;

namespace Caspian
{
    public sealed class Harbor
    {
        public readonly RoadMap Roads;
        public readonly List<Transform> Boats = new List<Transform>();
        readonly Dictionary<string, Mesh> meshes = new Dictionary<string, Mesh>();
        readonly Material paint;
        public Vector3 Node(int id) => new Vector3(Roads.X[id],0,Roads.Z[id]);
        public int Nearest(Vector3 p) => Roads.Nearest(p.x,p.z);

        public Harbor()
        {
            paint = new Material(Resources.Load<Shader>("HarborLit")) { enableInstancing = true };
            var pack = Resources.Load<TextAsset>("Harbor");
            if (!pack) throw new FileNotFoundException("Run node Unity/prepare.mjs before opening the project");
            using (var stream = new BinaryReader(new BufferedStream(
                new GZipStream(new MemoryStream(pack.bytes), CompressionMode.Decompress), 65536)))
            {
                Roads = new RoadMap(stream);
                int count = stream.ReadInt32();
                for (int k=0; k<count; ++k)
                {
                    string name = RoadMap.Label(stream);
                    var poses = new Vector4[stream.ReadInt32()];
                    for (int i=0; i<poses.Length; ++i)
                        poses[i] = new Vector4(stream.ReadSingle(),stream.ReadSingle(),-stream.ReadSingle(),stream.ReadSingle());
                    int n = stream.ReadInt32();
                    var points = new Vector3[n];
                    var normals = new Vector3[n];
                    var colors = new Color32[n];
                    var indices = new int[n];
                    for (int i=0; i<n; ++i)
                    {
                        points[i] = ReadVector(stream);
                        normals[i] = ReadVector(stream);
                        colors[i] = new Color32(stream.ReadByte(),stream.ReadByte(),stream.ReadByte(),stream.ReadByte());
                        indices[i] = i;
                    }
                    Mesh m = new Mesh { name = name, indexFormat = IndexFormat.UInt32 };
                    if (name=="Sea")
                    {
                        // Reduce vertex work on the dense shoreline mesh by sharing grid corners.
                        var corners = new Dictionary<Vector3,int>();
                        int used=0;
                        for (int i=0;i<n;i++)
                        {
                            Vector3 pt=points[i];
                            if (!corners.TryGetValue(pt,out var index))
                            {
                                index=used++;
                                points[index]=pt;
                                corners.Add(pt,index);
                            }
                            indices[i]=index;
                        }
                        System.Array.Resize(ref points,used);
                        System.Array.Resize(ref normals,used);
                        System.Array.Resize(ref colors,used);
                    }
                    m.vertices = points; m.normals = normals; m.colors32 = colors;
                    m.triangles = indices;
                    if (name=="Sea")
                    {
                        var bounds=m.bounds;
                        bounds.Expand(new Vector3(0,1.1f,0));
                        m.bounds=bounds;
                    }
                    m.UploadMeshData(true);
                    meshes.Add(name,m);
                    if (name=="Cabin" || name=="Steering" || name=="Taxi" || name=="Wagon" || name=="Sedan" || name=="StreetWheel") continue;
                    if (name.StartsWith("GT") || name.StartsWith("Unit") || name=="Drop") continue;
                    foreach (var p in poses)
                    {
                        var t = Spawn(name);
                        t.SetPositionAndRotation(new Vector3(p.x,p.y,p.z),Quaternion.Euler(0,p.w*Mathf.Rad2Deg,0));
                        if (name=="Launch") Boats.Add(t);
                        if (name=="Lamp") Night.Lamp(t);
                        if (name=="refinery") Waterfront.Steam(t);
                    }
                }
            }
            Resources.UnloadAsset(pack);
            BuildBounds();
        }

        static Vector3 ReadVector(BinaryReader r) => new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());

        public Transform Spawn(string key, Transform parent = null)
        {
            var go = new GameObject(key);
            go.transform.SetParent(parent,false);
            go.AddComponent<MeshFilter>().sharedMesh = meshes[key];
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = paint;
            if (key=="Sea") go.layer=10;
            if (key=="Drop" || key=="Sea") renderer.shadowCastingMode = ShadowCastingMode.Off;
            return go.transform;
        }

        static void Box(string name, float x, float z, float width, float depth, float height)
        {
            var box = new GameObject(name).AddComponent<BoxCollider>();
            box.gameObject.layer = 8;
            box.center = new Vector3(x,height/2,z);
            box.size = new Vector3(width,Mathf.Abs(height),depth);
        }

        void BuildBounds()
        {
            Box("West quay",60,-74.75f,110,124,-1);
            Box("East quay",147.5f,-74.75f,35,124,-1);
            for (int i=0; i<49; ++i)
            {
                int column = i%7;
                var p = Node(i);
                if (column == 4)
                {
                    if (Roads.Next[i,0] >= 0)
                        Box("Bridge",122.5f,p.z,15,8,-1);
                    else
                        Box("Canal rails",122.5f,p.z,16.6f,30,1.1f);
                }
                else if (column < 6 && i<42)
                    Box("City block",p.x+12.5f,p.z-9.5f,17,11,12);
            }
            Box("Boundary",5.5f,-74.75f,1,124,1.3f);
            Box("Boundary",164.5f,-74.75f,1,124,1.3f);
            Box("Boundary",85,-13.25f,160,1,1.3f);
            Box("Boundary",85,-136.25f,160,1,1.3f);
        }
    }
}
