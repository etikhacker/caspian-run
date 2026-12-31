using System;

namespace Caspian
{
    // SI units. The Blender coupe's track, wheelbase and radius are shared by both cars.
    public sealed class DriveModel
    {
        public const float Radius = .391f, Track = 1.88f, Wheelbase = 2.92f;
        static readonly float[] Ratios = { 3.46f, 2.17f, 1.48f, 1.13f, .91f, .76f };
        public float Steer, Hand, Motor, Brake, Rpm, Charge = 1;
        public bool Boost;
        public int Gear = 1;
        float shift, throttle;

        public void Reset()
        {
            Steer=Hand=Motor=Brake=Rpm=shift=throttle=0;
            Charge=1;
            Gear=1;
            Boost=false;
        }

        static float Clamp(float x) { return Math.Max(0, Math.Min(1, x)); }
        static float Approach(float x, float target, float delta)
        {
            return x + Math.Max(-delta, Math.Min(delta, target - x));
        }

        public void Tick(float dt, float speed, float wheelRpm, float pedal,
                         float turn, bool handbrake, bool nitro, float slip)
        {
            float v = Math.Abs(speed);
            float limit = 37 / (1 + .0048f * v * v);
            float target = Math.Max(-1, Math.Min(1, turn)) * limit;
            Steer = Approach(Steer, target, dt * (Steer * turn <= 0 ? 135 : 96));
            Hand = Approach(Hand, handbrake ? 1 : 0, dt * (handbrake ? 6 : 2.35f));
            bool braking = speed * pedal < -.45f;
            Brake = braking ? Math.Abs(pedal) : 0;
            if (Math.Abs(pedal) < .01f && v < .4f) Brake = .28f;
            throttle = Approach(throttle, braking ? 0 : pedal, dt * 5);
            Boost = nitro && !handbrake && pedal > 0 && speed > 3 && Charge > .005f;
            Charge = Clamp(Charge + dt * (Boost ? -.35f : (nitro ? 0 : .085f)));

            float shaft = Math.Abs(wheelRpm) * 3.73f;
            shift = Math.Max(0, shift - dt);
            if (pedal < 0 && !braking) Gear = -1;
            if (Gear < 0 && pedal > 0 && !braking) Gear = 1;
            if (Gear > 0 && shift == 0 && Hand < .1f && slip < .35f)
            {
                float rpm = shaft * Ratios[Gear-1];
                if (rpm > 6150 && Gear < Ratios.Length) { Gear++; shift = .17f; }
                else if (rpm < 2500 && Gear > 1) { Gear--; shift = .12f; }
            }
            float ratio = Gear < 0 ? 3.16f : Ratios[Gear-1];
            Rpm = Math.Max(900, shaft * ratio);
            float torque = 325 - 94 * (float)Math.Pow((Rpm - 4100) / 3400, 2);
            float traction = 1 - .78f * Clamp((slip - .19f) * 2.1f);
            Motor = torque * ratio * 3.73f * .45f * throttle * traction * (1 - Hand);
            if (Boost) Motor *= 1.42f;
            if (braking || shift > .07f || Rpm > 6950 || (Gear < 0 && v > 9) ||
                (speed > (Boost ? 43 : 35) && pedal > 0)) Motor = 0;
        }

        public static float Grip(float wetness,float speed)
        {
            float velocity=Clamp((Math.Abs(speed)-6)/23);
            return 1-Clamp(wetness)*(.22f+.095f*velocity);
        }

        public float WheelAngle(int side)
        {
            double tan = Math.Tan(Steer * Math.PI / 180);
            return (float)(Math.Atan(tan / (1 - side * Track * tan / (2 * Wheelbase))) * 180 / Math.PI);
        }
    }
}
