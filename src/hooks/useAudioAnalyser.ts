/**
 * Hook de Web Audio API con AnalyserNode para análisis espectral en tiempo real.
 * Extrae graves, medios, agudos, energía global y picos de beat en cada frame
 * reutilizando buffers internos para cero asignaciones de memoria.
 */

import { useCallback, useEffect, useRef } from 'react';
import { AudioMetrics } from '../scenes/types';
import { usePlayerStore } from '../store/usePlayerStore';
import { clamp, lerp } from '../lib/noise';

export interface UseAudioAnalyserReturn {
  /** Inicializa/reanuda el AudioContext tras gesto del usuario e inicia reproducción */
  unlockAndPlay: () => Promise<void>;
  /** Lee las bandas espectrales actuales en el buffer compartido (sin allocs) */
  sampleAudio: (time: number, dt: number) => AudioMetrics;
  /** Devuelve el tiempo exacto en segundos del elemento <audio> */
  getExactTime: () => number;
}

export function useAudioAnalyser(): UseAudioAnalyserReturn {
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const prevBassRef = useRef<number>(0);

  const metricsRef = useRef<AudioMetrics>({
    bass: 0,
    mid: 0,
    treble: 0,
    energy: 0,
    beat: 0,
  });

  const audioUrl = usePlayerStore((s) => s.audioUrl);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const seekRequest = usePlayerStore((s) => s.seekRequest);

  // Creación del elemento <audio> una sola vez
  useEffect(() => {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    audio.src = usePlayerStore.getState().audioUrl;
    audio.volume = usePlayerStore.getState().volume;
    audio.muted = usePlayerStore.getState().isMuted;

    const handleLoadedMetadata = (): void => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        usePlayerStore.getState().setDuration(audio.duration);
        usePlayerStore.getState().setAudioError(null);
      }
    };

    const handleEnded = (): void => {
      usePlayerStore.getState().markEnded();
    };

    const handleError = (): void => {
      usePlayerStore
        .getState()
        .setAudioError('Unable to load the Circe audio track. Please reload to retry.');
      usePlayerStore.getState().setPlaying(false);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    audioElRef.current = audio;

    return () => {
      audio.pause();
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.src = '';
      audioElRef.current = null;

      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
      audioCtxRef.current = null;
      analyserRef.current = null;
      sourceRef.current = null;
    };
  }, []);

  // Conexión perezosa del grafo Web Audio tras gesto del usuario
  const ensureAudioGraph = useCallback((): void => {
    const audio = audioElRef.current;
    if (!audio || audioCtxRef.current) {
      return;
    }

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) {
      return;
    }

    const ctx = new AudioCtxCtor();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.78;

    const source = ctx.createMediaElementSource(audio);
    source.connect(analyser);
    analyser.connect(ctx.destination);

    audioCtxRef.current = ctx;
    analyserRef.current = analyser;
    sourceRef.current = source;
    freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  }, []);

  // Cambio de pista de audio (MP3 por defecto o MP3 local del usuario)
  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) {
      return;
    }
    const wasPlaying = usePlayerStore.getState().isPlaying;
    audio.src = audioUrl;
    audio.load();
    if (wasPlaying) {
      void audio.play().catch(() => {
        usePlayerStore.getState().setPlaying(false);
      });
    }
  }, [audioUrl]);

  // Sincronización de volumen y silencio
  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) {
      return;
    }
    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  // Sincronización de saltos en la barra de progreso
  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio || !seekRequest) {
      return;
    }
    if (Number.isFinite(seekRequest.time)) {
      try {
        audio.currentTime = seekRequest.time;
      } catch {
        // Si los metadatos aún no cargan, el estado visual conserva el tiempo solicitado
      }
    }
  }, [seekRequest]);

  // Sincronización Play / Pausa con el store
  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) {
      return;
    }

    if (isPlaying) {
      ensureAudioGraph();
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      void audio.play().catch(() => {
        usePlayerStore.getState().setPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, ensureAudioGraph]);

  // Actualización periódica de `currentTime` en Zustand (~20Hz) para UI/letras sin saturar React
  useEffect(() => {
    let timerId = 0;

    const syncClock = (): void => {
      const audio = audioElRef.current;
      const store = usePlayerStore.getState();
      if (audio && store.isPlaying && !audio.paused) {
        store.setCurrentTime(audio.currentTime);
      }
    };

    timerId = window.setInterval(syncClock, 50);
    return () => {
      window.clearInterval(timerId);
    };
  }, []);

  const unlockAndPlay = useCallback(async (): Promise<void> => {
    ensureAudioGraph();
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume().catch(() => undefined);
    }
    const audio = audioElRef.current;
    usePlayerStore.getState().enterExperience();
    if (audio) {
      try {
        await audio.play();
        usePlayerStore.getState().setPlaying(true);
        usePlayerStore.getState().setAudioError(null);
      } catch {
        // En entornos sin permiso de autoplay, la experiencia entra lista en pausa
        usePlayerStore.getState().setPlaying(false);
      }
    }
  }, [ensureAudioGraph]);

  const getExactTime = useCallback((): number => {
    const audio = audioElRef.current;
    const store = usePlayerStore.getState();
    if (audio && store.isPlaying && !audio.paused) {
      return audio.currentTime;
    }
    return store.currentTime;
  }, []);

  const sampleAudio = useCallback((time: number, dt: number): AudioMetrics => {
    const metrics = metricsRef.current;
    const analyser = analyserRef.current;
    const freqData = freqDataRef.current;
    const audio = audioElRef.current;
    const isActivelyPlaying = Boolean(
      audio && !audio.paused && usePlayerStore.getState().isPlaying,
    );

    if (analyser && freqData && isActivelyPlaying) {
      analyser.getByteFrequencyData(freqData);
      const sampleRate = audioCtxRef.current?.sampleRate ?? 44100;
      const binHz = sampleRate / analyser.fftSize;

      const bassEnd = Math.min(freqData.length - 1, Math.max(2, Math.round(250 / binHz)));
      const midEnd = Math.min(freqData.length - 1, Math.max(bassEnd + 1, Math.round(2000 / binHz)));
      const trebleEnd = Math.min(
        freqData.length - 1,
        Math.max(midEnd + 1, Math.round(14000 / binHz)),
      );

      let bassSum = 0;
      for (let i = 1; i <= bassEnd; i++) bassSum += freqData[i];
      const rawBass = bassSum / (Math.max(1, bassEnd) * 255);

      let midSum = 0;
      for (let i = bassEnd + 1; i <= midEnd; i++) midSum += freqData[i];
      const rawMid = midSum / (Math.max(1, midEnd - bassEnd) * 255);

      let trebleSum = 0;
      for (let i = midEnd + 1; i <= trebleEnd; i++) trebleSum += freqData[i];
      const rawTreble = trebleSum / (Math.max(1, trebleEnd - midEnd) * 255);

      const smooth = Math.min(1, dt * 18);
      metrics.bass = lerp(metrics.bass, clamp(rawBass * 1.35, 0, 1), smooth);
      metrics.mid = lerp(metrics.mid, clamp(rawMid * 1.45, 0, 1), smooth);
      metrics.treble = lerp(metrics.treble, clamp(rawTreble * 1.65, 0, 1), smooth);
      metrics.energy = clamp(metrics.bass * 0.45 + metrics.mid * 0.35 + metrics.treble * 0.2, 0, 1);

      const bassDelta = metrics.bass - prevBassRef.current;
      prevBassRef.current = metrics.bass;
      if (bassDelta > 0.08 && metrics.bass > 0.42) {
        metrics.beat = clamp(bassDelta * 5.2 + metrics.bass * 0.4, 0, 1);
      } else {
        metrics.beat = Math.max(0, metrics.beat - dt * 3.8);
      }

      return metrics;
    }

    // Respiración ambiental sutil cuando la pista está pausada o en pantalla inicial
    const idlePulse = Math.sin(time * 1.65) * 0.5 + 0.5;
    metrics.bass = lerp(metrics.bass, 0.14 + idlePulse * 0.12, Math.min(1, dt * 6));
    metrics.mid = lerp(metrics.mid, 0.12 + (Math.sin(time * 2.2) * 0.5 + 0.5) * 0.1, Math.min(1, dt * 6));
    metrics.treble = lerp(metrics.treble, 0.08 + (Math.cos(time * 3.1) * 0.5 + 0.5) * 0.08, Math.min(1, dt * 6));
    metrics.energy = (metrics.bass + metrics.mid + metrics.treble) / 3;
    metrics.beat = Math.max(0, metrics.beat - dt * 4);
    return metrics;
  }, []);

  return { unlockAndPlay, sampleAudio, getExactTime };
}
