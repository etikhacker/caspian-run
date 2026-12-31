using UnityEngine;

namespace Caspian
{
    // Synthesize firing pulses and filtered road noise directly into the audio buffer.
    [RequireComponent(typeof(AudioSource))]
    public sealed class EngineAudio : MonoBehaviour
    {
        Car car;
        volatile float rpm, load, skid, volume;
        float rate, phase, hiss, frequency, level;
        uint seed = 753;
        void Awake()
        {
            car = GetComponent<Car>();
            rate = AudioSettings.outputSampleRate;
        }
        void Update()
        {
            rpm = Mathf.Clamp(car.Drive.Rpm,850,7000);
            load = Mathf.Abs(car.Pedal);
            skid = Mathf.Clamp01((car.Slide-.19f)*2+car.Drive.Hand)*Mathf.Clamp01(Mathf.Abs(car.Speed)/7);
            volume = Time.timeScale>0 ? .12f : 0;
        }
        void OnAudioFilterRead(float[] samples, int channels)
        {
            if (rate<=0) return;
            float target = rpm/30, torque = load, slip = skid, amp = volume;
            for (int i=0;i<samples.Length;i+=channels)
            {
                frequency += (target-frequency)*.0004f;
                phase += frequency/rate;
                if (phase>=1) phase--;
                seed = unchecked(seed*1664525u+1013904223u);
                float noise = (seed>>8)/8388608f-1;
                hiss += .22f*(noise-hiss);
                float a = phase*6.2831853f;
                float pulse = Mathf.Sin(a)+.42f*Mathf.Sin(2*a)+.18f*Mathf.Sin(4*a);
                level += (amp-level)*.001f;
                float sample = level*((.37f+.46f*torque)*pulse+slip*(1.5f*hiss+.23f*noise));
                for (int c=0;c<channels;c++) samples[i+c]+=sample;
            }
        }
    }
}
