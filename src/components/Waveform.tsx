import React, { useEffect, useRef } from 'react';

interface WaveformProps {
  status: 'idle' | 'listening' | 'thinking' | 'speaking';
  theme: 'dark' | 'light' | 'nebula';
  personalityColor: string; // Tailwind bg gradient class e.g. "from-pink-500 to-amber-500"
}

export default function Waveform({ status, theme, personalityColor }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);

  // Parse color profile to use in canvas drawn gradients
  const getColorPalette = (statusArg: string) => {
    if (statusArg === 'listening') {
      return {
        primary: '#f43f5e', // rose-500
        secondary: '#ec4899', // pink-500
        accent: '#c084fc', // purple-400
        glow: 'rgba(244, 63, 94, 0.4)'
      };
    } else if (statusArg === 'thinking') {
      return {
        primary: '#8b5cf6', // violet-500
        secondary: '#6366f1', // indigo-500
        accent: '#06b6d4', // cyan-500
        glow: 'rgba(139, 92, 246, 0.4)'
      };
    } else if (statusArg === 'speaking') {
      // Return custom shades based on actual personality
      if (personalityColor.includes('pink') || personalityColor.includes('rose')) {
        return { primary: '#f43f5e', secondary: '#f59e0b', accent: '#ec4899', glow: 'rgba(244, 63, 94, 0.4)' };
      }
      if (personalityColor.includes('cyan') || personalityColor.includes('blue')) {
        return { primary: '#06b6d4', secondary: '#3b82f6', accent: '#6366f1', glow: 'rgba(6, 182, 212, 0.4)' };
      }
      if (personalityColor.includes('teal') || personalityColor.includes('emerald')) {
        return { primary: '#14b8a6', secondary: '#10b981', accent: '#8b5cf6', glow: 'rgba(20, 184, 166, 0.4)' };
      }
      // Playful (yellow/orange/red)
      return { primary: '#eab308', secondary: '#f97316', accent: '#ef4444', glow: 'rgba(234, 179, 8, 0.4)' };
    }
    // Idle state
    return {
      primary: 'rgba(139, 92, 246, 0.3)',
      secondary: 'rgba(99, 102, 241, 0.2)',
      accent: 'rgba(255, 255, 255, 0.1s)',
      glow: 'rgba(139, 92, 246, 0.0)'
    };
  };

  // Connect to user's real mic input when active, to draw real voices!
  useEffect(() => {
    if (status === 'listening') {
      const initAudio = async () => {
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          streamRef.current = stream;

          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          const audioCtx = new AudioContextClass();
          audioContextRef.current = audioCtx;

          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          analyserRef.current = analyser;

          const source = audioCtx.createMediaStreamSource(stream);
          source.connect(analyser);

          const bufferLength = analyser.frequencyBinCount;
          dataArrayRef.current = new Uint8Array(bufferLength);
        } catch (e) {
          console.warn('Microphone stream initialization for audio waveform failed or was blocked. Falling back to algorithmic waves.', e);
        }
      };
      initAudio();
    }

    return () => {
      // Clean up audio stream & context
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
      analyserRef.current = null;
      dataArrayRef.current = null;
    };
  }, [status]);

  // Main canvas rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 600);
    let height = (canvas.height = 80);

    const resizeObserver = new ResizeObserver(() => {
      if (canvas && canvas.parentElement) {
        width = canvas.width = canvas.parentElement.clientWidth;
      }
    });
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    let phase = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Fetch dynamic colors based on state
      const colors = getColorPalette(status);

      // Retrieve microphone actual data if available
      let micAmplitude = 0;
      let hasRealMicData = false;

      if (status === 'listening' && analyserRef.current && dataArrayRef.current) {
        analyserRef.current.getByteFrequencyData(dataArrayRef.current);
        const total = dataArrayRef.current.reduce((acc, val) => acc + val, 0);
        micAmplitude = total / dataArrayRef.current.length;
        hasRealMicData = micAmplitude > 0;
      }

      const centerY = height / 2;

      if (status === 'idle') {
        // Flat breathing elegant line
        ctx.beginPath();
        ctx.strokeStyle = colors.primary;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 0;

        ctx.moveTo(0, centerY);
        const wavePoints = 50;
        for (let i = 0; i <= wavePoints; i++) {
          const x = (i / wavePoints) * width;
          const offset = Math.sin(x * 0.01 + phase) * 2;
          ctx.lineTo(x, centerY + offset);
        }
        ctx.stroke();
        phase += 0.05;
      } else if (status === 'thinking') {
        // Slow glowing high science/AI sinusoidal wave
        const numWaves = 3;
        for (let w = 0; w < numWaves; w++) {
          ctx.beginPath();
          ctx.lineWidth = w === 0 ? 3 : 1.5;
          ctx.strokeStyle = w === 0 ? colors.primary : w === 1 ? colors.secondary : colors.accent;
          ctx.shadowColor = colors.glow;
          ctx.shadowBlur = w === 0 ? 15 : 5;

          const amplitude = (15 - w * 4) * (0.8 + Math.sin(phase * 2) * 0.2);
          const frequency = 0.015 + w * 0.005;
          const speed = 0.06 - w * 0.015;

          ctx.moveTo(0, centerY);
          for (let x = 0; x < width; x++) {
            const y = centerY + Math.sin(x * frequency + phase * (speed * 10)) * amplitude;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        phase += 0.01;
      } else if (status === 'listening') {
        // Reactive standard waveform showing rich particles or vertical lines
        const barsCount = 38;
        const barWidth = 6;
        const spacing = 12;
        const totalWidth = barsCount * (barWidth + spacing);
        const startX = (width - totalWidth) / 2;

        ctx.shadowBlur = 10;
        ctx.shadowColor = colors.glow;

        for (let i = 0; i < barsCount; i++) {
          // Fallback algorithm amplitude if mic is not active or blocked
          let amplitudeScalar = 1;
          if (hasRealMicData && dataArrayRef.current) {
            const dataIndex = Math.floor((i / barsCount) * dataArrayRef.current.length * 0.6);
            amplitudeScalar = dataArrayRef.current[dataIndex] / 255;
          } else {
            // Simulated voice wave using trig functions to feel highly organic and responsive
            amplitudeScalar = Math.sin(i * 0.15 + phase) * Math.cos(i * 0.05 + phase * 0.7);
            amplitudeScalar = Math.abs(amplitudeScalar);
          }

          const baseHeight = 6 + amplitudeScalar * 50;
          const x = startX + i * (barWidth + spacing);
          const y = centerY - baseHeight / 2;

          // Color gradient over the bar sequence
          const relativePos = i / barsCount;
          const barGrad = ctx.createLinearGradient(x, y, x, y + baseHeight);
          barGrad.addColorStop(0, colors.primary);
          barGrad.addColorStop(0.5, colors.secondary);
          barGrad.addColorStop(1, colors.accent);

          ctx.fillStyle = barGrad;
          
          // Draw fully rounded pill shapes
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, baseHeight, barWidth / 2);
          ctx.fill();
        }

        phase += 0.15;
      } else if (status === 'speaking') {
        // Premium overlapping colorful speech waves
        const numWaves = 4;
        for (let w = 0; w < numWaves; w++) {
          ctx.beginPath();
          ctx.lineWidth = w === 0 ? 3 : 1.5;
          ctx.strokeStyle = w === 0 ? colors.primary : w === 1 ? colors.secondary : w === 2 ? colors.accent : '#ffffff';
          ctx.shadowColor = colors.glow;
          ctx.shadowBlur = w === 0 ? 12 : 3;

          // Generate conversational audio pulsing (simulates words spoken aloud)
          const audioPulse = 0.5 + Math.sin(phase * 4) * Math.cos(phase * 1.5) * 0.5;
          const amplitude = (25 - w * 5) * Math.max(0.15, audioPulse);
          const freq = 0.02 + w * 0.008;

          ctx.moveTo(0, centerY);
          for (let x = 0; x < width; x++) {
            // Apply a nice envelope so the wave smoothly goes to 0 near edge boundaries
            const envelope = Math.sin((x / width) * Math.PI);
            const y = centerY + Math.sin(x * freq + phase * 6) * amplitude * envelope;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        phase += 0.035;
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      resizeObserver.disconnect();
    };
  }, [status, personalityColor]);

  // Floating label indicating real status in style of modern AI cockpit
  const getStatusLabelText = () => {
    switch (status) {
      case 'listening': return 'Listening to voice input...';
      case 'thinking': return 'Aura is formulating speech response...';
      case 'speaking': return 'Aura is speaking...';
      default: return 'Active Listening Off';
    }
  };

  const getBadgeColorClasses = () => {
    switch (status) {
      case 'listening': return 'bg-rose-500/10 text-rose-400 border-rose-500/25 animate-pulse';
      case 'thinking': return 'bg-violet-500/10 text-violet-400 border-violet-500/25';
      case 'speaking': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25';
      default: return 'bg-white/5 text-slate-400 border-white/10';
    }
  };

  return (
    <div id="visualizer-wrapper" className="w-full flex flex-col items-center gap-2 p-3 bg-black/10 rounded-2xl border border-white/5 backdrop-blur-md">
      <div className="w-full flex items-center justify-between px-4">
        <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 font-mono">Quantum Soundfield</span>
        <div className={`text-[9px] font-extrabold tracking-widest uppercase border px-2.5 py-1 rounded-full ${getBadgeColorClasses()} transition-colors font-mono`}>
          {getStatusLabelText()}
        </div>
      </div>
      
      <div className="w-full h-20 relative overflow-hidden flex items-center justify-center">
        <canvas ref={canvasRef} className="w-full h-full block cursor-pointer" title="Interactive visualizer - speak to see real-time reactiveness" />
      </div>
    </div>
  );
}
