using System;
using System.IO;
using System.Text;

namespace Caspian
{
    public sealed class RoadMap
    {
        public readonly int[,] Next, Visits;
        public readonly float[] X, Z;
        public readonly float[,] Distance;
        public int Count { get { return X.Length; } }

        public static string Label(BinaryReader stream)
        {
            int n = stream.ReadInt32();
            if (n < 1 || n > 64) throw new InvalidDataException("Bad asset name");
            return Encoding.UTF8.GetString(stream.ReadBytes(n));
        }

        public RoadMap(BinaryReader stream)
        {
            if (Label(stream) != "CASPIAN-1") throw new InvalidDataException("Rebuild Harbor.bytes");
            int n = stream.ReadInt32();
            if (n != 49) throw new InvalidDataException("Unexpected port layout");
            Next = new int[n,4];
            Visits = new int[n,n];
            Distance = new float[n,n];
            X = new float[n]; Z = new float[n];
            for (int i=0; i<n; ++i)
            {
                X[i] = stream.ReadSingle(); Z[i] = stream.ReadSingle();
                for (int d=0; d<4; ++d) Next[i,d] = stream.ReadInt32();
                for (int j=0; j<n; ++j) Distance[i,j] = i==j ? 0 : float.PositiveInfinity;
            }
            for (int i=0; i<n; ++i)
                for (int d=0; d<4; ++d)
                {
                    int j = Next[i,d];
                    if (j < 0) continue;
                    Distance[i,j] = Math.Abs(X[i]-X[j]) + Math.Abs(Z[i]-Z[j]);
                }
            for (int k=0; k<n; ++k)
                for (int a=0; a<n; ++a)
                    for (int b=0; b<n; ++b)
                        Distance[a,b] = Math.Min(Distance[a,b], Distance[a,k]+Distance[k,b]);
        }

        public int Nearest(float x, float z)
        {
            int best = 0;
            float min = float.PositiveInfinity;
            for (int i=0; i<Count; ++i)
            {
                float dx = x-X[i], dz = z-Z[i], cost = dx*dx + dz*dz;
                if (cost < min) { min = cost; best = i; }
            }
            return best;
        }

        public void Learn(int from, int to)
        {
            for (int d=0; d<4; ++d)
                if (Next[from,d] == to) Visits[from,to]++;
        }

        public int Predict(int node, int prev)
        {
            int best = node, confidence = 0;
            for (int d=0; d<4; ++d)
            {
                int to = Next[node,d];
                if (to >= 0 && to != prev && Visits[node,to] > confidence)
                {
                    confidence = Visits[node,to];
                    best = to;
                }
            }
            return best;
        }

        public int Route(int node, int prev, int target)
        {
            int best = prev;
            float min = float.PositiveInfinity;
            for (int d=0; d<4; ++d)
            {
                int to = Next[node,d];
                if (to < 0 || to == prev) continue;
                float cost = Distance[to,target] + Distance[node,to];
                if (cost < min) { best = to; min = cost; }
            }
            return best;
        }
    }
}
