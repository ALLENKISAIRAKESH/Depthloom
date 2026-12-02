export interface AudioBands {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
}

export const SILENT_AUDIO_BANDS: AudioBands = {
  bass: 0,
  mid: 0,
  treble: 0,
  energy: 0,
};

/**
 * Compute normalized [0..1] bass, mid, treble, and overall energy from FFT magnitude bytes.
 */
export function computeAudioBands(bins: Uint8Array): AudioBands {
  if (bins.length === 0) return SILENT_AUDIO_BANDS;

  const bassEnd = Math.max(1, Math.floor(bins.length * 0.14));
  const midEnd = Math.max(bassEnd + 1, Math.floor(bins.length * 0.52));

  let bassSum = 0;
  let midSum = 0;
  let trebleSum = 0;

  for (let i = 0; i < bins.length; i++) {
    const norm = bins[i] / 255;
    if (i < bassEnd) bassSum += norm;
    else if (i < midEnd) midSum += norm;
    else trebleSum += norm;
  }

  const bass = bassSum / bassEnd;
  const mid = midSum / Math.max(1, midEnd - bassEnd);
  const treble = trebleSum / Math.max(1, bins.length - midEnd);
  const energy = Math.min(1, bass * 0.5 + mid * 0.35 + treble * 0.15);

  return { bass, mid, treble, energy };
}

export interface AudioReactiveSession {
  sourceLabel: string;
  kind: "file" | "microphone";
  sample: () => AudioBands;
  togglePlay?: () => Promise<boolean>;
  isPlaying: () => boolean;
  stop: () => void;
}

/**
 * Start a local audio-file reactive session using Web Audio API (no upload, no mic permission).
 */
export async function createAudioFileSession(file: File): Promise<AudioReactiveSession> {
  if (!file.type.startsWith("audio/")) {
    throw new Error("Choose an audio file (MP3, WAV, OGG, or M4A).");
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Web Audio API is not supported in this browser.");
  }

  const objectUrl = URL.createObjectURL(file);
  const audio = new Audio();
  audio.src = objectUrl;
  audio.loop = true;
  audio.crossOrigin = "anonymous";

  const ctx = new AudioCtx();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.78;

  const source = ctx.createMediaElementSource(audio);
  source.connect(analyser);
  analyser.connect(ctx.destination);

  const bins = new Uint8Array(analyser.frequencyBinCount);
  await ctx.resume();
  await audio.play();

  return {
    sourceLabel: file.name,
    kind: "file",
    sample: () => {
      if (audio.paused) return SILENT_AUDIO_BANDS;
      analyser.getByteFrequencyData(bins);
      return computeAudioBands(bins);
    },
    togglePlay: async () => {
      if (audio.paused) {
        await ctx.resume();
        await audio.play();
        return true;
      }
      audio.pause();
      return false;
    },
    isPlaying: () => !audio.paused,
    stop: () => {
      audio.pause();
      source.disconnect();
      analyser.disconnect();
      void ctx.close();
      URL.revokeObjectURL(objectUrl);
    },
  };
}

/**
 * Start an explicit user-triggered microphone reactive session.
 */
export async function createMicrophoneSession(): Promise<AudioReactiveSession> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone capture is not supported in this browser.");
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Web Audio API is not supported in this browser.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  const ctx = new AudioCtx();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.75;

  const source = ctx.createMediaStreamSource(stream);
  source.connect(analyser);
  const bins = new Uint8Array(analyser.frequencyBinCount);

  return {
    sourceLabel: "Live microphone",
    kind: "microphone",
    sample: () => {
      analyser.getByteFrequencyData(bins);
      return computeAudioBands(bins);
    },
    isPlaying: () => true,
    stop: () => {
      stream.getTracks().forEach((track) => track.stop());
      source.disconnect();
      analyser.disconnect();
      void ctx.close();
    },
  };
}
