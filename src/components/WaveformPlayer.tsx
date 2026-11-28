import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  base64ToAudioBlob,
  base64ToUint8Array,
  downloadWavFile,
  formatTimecode,
  slugifyFilename,
} from '../utils/audioStorage';

interface WaveformPlayerProps {
  audioBase64: string | null;
  mimeType: string;
  title: string;
  voiceSummary: string;
  model: string;
  isGenerating: boolean;
  autoPlaySignal: number;
  onDurationDetected?: (durationSec: number) => void;
}

const BAR_COUNT = 104;
const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

export const WaveformPlayer: React.FC<WaveformPlayerProps> = ({
  audioBase64,
  mimeType,
  title,
  voiceSummary,
  model,
  isGenerating,
  autoPlaySignal,
  onDurationDetected,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const isDraggingRef = useRef(false);

  const [peaks, setPeaks] = useState<number[]>([]);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  // Decode WAV bytes into normalized amplitude peaks for the waveform canvas
  useEffect(() => {
    if (!audioBase64) {
      setPeaks([]);
      setDuration(0);
      setCurrentTime(0);
      setIsPlaying(false);
      return;
    }

    let cancelled = false;
    const blob = base64ToAudioBlob(audioBase64, mimeType);
    const nextUrl = URL.createObjectURL(blob);

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    objectUrlRef.current = nextUrl;

    const audio = audioRef.current;
    if (audio) {
      audio.src = nextUrl;
      audio.playbackRate = playbackRate;
      audio.volume = isMuted ? 0 : volume;
      audio.load();
    }

    const decodeWaveform = async () => {
      try {
        const bytes = base64ToUint8Array(audioBase64);
        const arrayBuf = bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ) as ArrayBuffer;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(arrayBuf);
        if (cancelled) {
          await ctx.close();
          return;
        }

        const channel = decoded.getChannelData(0);
        const blockSize = Math.max(1, Math.floor(channel.length / BAR_COUNT));
        const rawPeaks: number[] = [];
        let maxAmp = 0;

        for (let i = 0; i < BAR_COUNT; i++) {
          const start = i * blockSize;
          const end = Math.min(channel.length, start + blockSize);
          let peak = 0;
          for (let j = start; j < end; j++) {
            const abs = Math.abs(channel[j]);
            if (abs > peak) peak = abs;
          }
          rawPeaks.push(peak);
          if (peak > maxAmp) maxAmp = peak;
        }

        const norm = maxAmp > 0.001 ? maxAmp : 1;
        const normalized = rawPeaks.map((p) => Math.max(0.08, p / norm));

        setPeaks(normalized);
        setDuration(decoded.duration);
        setCurrentTime(0);
        if (onDurationDetected && decoded.duration > 0) {
          onDurationDetected(decoded.duration);
        }
        await ctx.close();
      } catch {
        if (!cancelled) {
          setPeaks(Array.from({ length: BAR_COUNT }, () => 0.28));
        }
      }
    };

    void decodeWaveform();

    return () => {
      cancelled = true;
    };
  }, [audioBase64, mimeType]);

  // Auto-play newly generated take when requested
  useEffect(() => {
    if (autoPlaySignal > 0 && audioRef.current && audioBase64) {
      const audio = audioRef.current;
      audio.currentTime = 0;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [autoPlaySignal, audioBase64]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const drawWaveform = useCallback(
    (progressRatio: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width === 0 || height === 0) return;

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const barSource = peaks.length > 0 ? peaks : Array.from({ length: BAR_COUNT }, () => 0.14);
      const totalBars = barSource.length;
      const slotWidth = width / totalBars;
      const barWidth = Math.max(2, Math.min(4, slotWidth * 0.58));
      const midY = height / 2;
      const maxBarHeight = height - 10;

      for (let i = 0; i < totalBars; i++) {
        const barRatio = (i + 0.5) / totalBars;
        const barH = Math.max(3, barSource[i] * maxBarHeight);
        const x = i * slotWidth + (slotWidth - barWidth) / 2;
        const y = midY - barH / 2;

        if (peaks.length === 0) {
          ctx.fillStyle = '#E2E8F0';
        } else if (barRatio <= progressRatio) {
          ctx.fillStyle = '#2563EB';
        } else {
          ctx.fillStyle = '#CBD5E1';
        }

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 1.5);
        ctx.fill();
      }

      if (peaks.length > 0 && progressRatio > 0 && progressRatio < 1) {
        const headX = progressRatio * width;
        ctx.fillStyle = '#1D4ED8';
        ctx.fillRect(headX - 1, 2, 2, height - 4);
      }

      ctx.restore();
    },
    [peaks]
  );

  // Redraw waveform on state/size changes and animate smoothly during playback
  useEffect(() => {
    const ratio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
    drawWaveform(ratio);
  }, [currentTime, duration, drawWaveform, peaks]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const ratio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
      drawWaveform(ratio);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [currentTime, duration, drawWaveform]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = () => {
      const audio = audioRef.current;
      if (audio) {
        setCurrentTime(audio.currentTime);
        if (audio.duration && Number.isFinite(audio.duration) && audio.duration !== duration) {
          setDuration(audio.duration);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, duration]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !audioBase64) return;
    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const restart = async () => {
    const audio = audioRef.current;
    if (!audio || !audioBase64) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const nextRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    const muted = nextVol === 0;
    setIsMuted(muted);
    if (audioRef.current) {
      audioRef.current.volume = nextVol;
    }
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.volume = nextMuted ? 0 : volume || 0.8;
    }
  };

  const seekFromClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio || !audioBase64 || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const nextTime = ratio * duration;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  return (
    <section
      aria-label="Audio output monitor"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
            if (onDurationDetected) onDurationDetected(d);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(duration);
        }}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-slate-900 truncate">
            {audioBase64 ? title : 'Audio Monitor'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 truncate">
            {isGenerating
              ? 'Synthesizing 24 kHz WAV audio...'
              : audioBase64
                ? `${voiceSummary} · ${model} · 24 kHz WAV`
                : 'Generate speech above to inspect and download the WAV waveform'}
          </p>
        </div>

        <div className="font-mono text-xs font-medium text-slate-700 tabular-nums shrink-0">
          {formatTimecode(currentTime)} <span className="text-slate-400">/</span>{' '}
          {formatTimecode(duration)}
        </div>
      </div>

      {/* Interactive waveform canvas */}
      <div className="mt-4 relative">
        <canvas
          ref={canvasRef}
          role="slider"
          tabIndex={audioBase64 ? 0 : -1}
          aria-label="Audio playback position"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration * 10) / 10}
          aria-valuenow={Math.round(currentTime * 10) / 10}
          onKeyDown={(e) => {
            if (!audioRef.current || !audioBase64 || duration <= 0) return;
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              const next = Math.min(duration, audioRef.current.currentTime + 2);
              audioRef.current.currentTime = next;
              setCurrentTime(next);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              const next = Math.max(0, audioRef.current.currentTime - 2);
              audioRef.current.currentTime = next;
              setCurrentTime(next);
            } else if (e.key === ' ') {
              e.preventDefault();
              void togglePlay();
            }
          }}
          onPointerDown={(e) => {
            if (!audioBase64) return;
            isDraggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            seekFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (isDraggingRef.current) {
              seekFromClientX(e.clientX);
            }
          }}
          onPointerUp={(e) => {
            if (isDraggingRef.current) {
              isDraggingRef.current = false;
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          className={`h-20 w-full rounded-lg bg-slate-50 border border-slate-200/80 ${
            audioBase64 ? 'cursor-pointer' : 'cursor-default'
          } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600`}
        />
        {isGenerating && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-white/80">
            <span className="text-xs font-medium text-slate-700">
              Rendering studio audio...
            </span>
          </div>
        )}
      </div>

      {/* Transport & export controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!audioBase64 || isGenerating}
            onClick={() => void togglePlay()}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            disabled={!audioBase64 || isGenerating}
            onClick={() => void restart()}
            aria-label="Restart from beginning"
            title="Restart from beginning"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={!audioBase64 || isGenerating}
            onClick={cycleSpeed}
            aria-label={`Playback speed ${playbackRate}x`}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-medium text-slate-700 tabular-nums transition-colors duration-150 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {playbackRate.toFixed(playbackRate === 1 ? 1 : 2).replace(/\.00$/, '.0')}x
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label="Volume"
              className="h-1.5 w-20 cursor-pointer accent-blue-600"
            />
          </div>

          <button
            type="button"
            disabled={!audioBase64 || isGenerating}
            onClick={() => {
              if (audioBase64) {
                downloadWavFile(audioBase64, slugifyFilename(title), mimeType);
              }
            }}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Download className="h-4 w-4" />
            <span>Download WAV</span>
          </button>
        </div>
      </div>
    </section>
  );
};
