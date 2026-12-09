/**
 * 16kHz Mono PCM -> WAV Phrase-Aware (VAD) Chunk Recorder
 *
 * Buffers speech continuously and flushes on a ~550ms natural pause
 * (or at 8s max), with a 150ms pre-roll so words are never chopped mid-syllable.
 */

const TARGET_SAMPLE_RATE = 16000;
const PRE_ROLL_SAMPLES = Math.floor(TARGET_SAMPLE_RATE * 0.15); // 150ms pre-roll
const MIN_SPEECH_SAMPLES = Math.floor(TARGET_SAMPLE_RATE * 0.45); // 450ms min utterance
const MAX_CHUNK_SAMPLES = TARGET_SAMPLE_RATE * 8; // 8s max continuous phrase
const SILENCE_HANGOVER_MS = 550; // flush after 550ms pause
const SPEECH_RMS_THRESHOLD = 0.014;

function downsampleTo16k(input: Float32Array, inputRate: number): Float32Array {
  if (inputRate === TARGET_SAMPLE_RATE) return input;
  const ratio = inputRate / TARGET_SAMPLE_RATE;
  const newLength = Math.floor(input.length / ratio);
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), input.length);
    let sum = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
    }
    result[i] = sum / Math.max(1, end - start);
  }
  return result;
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([buffer], { type: "audio/wav" });
}

function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
  }
  return Math.sqrt(sum / samples.length);
}

export interface AudioChunkRecorderOptions {
  onChunk: (wavBlob: Blob) => void;
  onLevel?: (level: number) => void;
}

export class AudioChunkRecorder {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private preRoll: number[] = [];
  private speechBuffer: number[] = [];
  private isSpeaking = false;
  private lastSpeechTime = 0;
  private options: AudioChunkRecorderOptions;

  constructor(options: AudioChunkRecorderOptions) {
    this.options = options;
  }

  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    this.audioCtx = new AudioCtx({ sampleRate: TARGET_SAMPLE_RATE });
    const actualRate = this.audioCtx.sampleRate;

    this.source = this.audioCtx.createMediaStreamSource(this.stream);
    this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (event) => {
      const input = event.inputBuffer.getChannelData(0);
      const rms = computeRms(input);
      this.options.onLevel?.(Math.min(100, rms * 500));

      const downsampled = downsampleTo16k(input, actualRate);
      const now = Date.now();

      if (rms >= SPEECH_RMS_THRESHOLD) {
        if (!this.isSpeaking) {
          this.isSpeaking = true;
          // Prepend pre-roll so the first syllable isn't clipped
          this.speechBuffer.push(...this.preRoll);
          this.preRoll = [];
        }
        this.lastSpeechTime = now;
        for (let i = 0; i < downsampled.length; i++) {
          this.speechBuffer.push(downsampled[i]);
        }
      } else if (this.isSpeaking) {
        for (let i = 0; i < downsampled.length; i++) {
          this.speechBuffer.push(downsampled[i]);
        }
        if (now - this.lastSpeechTime >= SILENCE_HANGOVER_MS) {
          this.flushSpeech();
        }
      } else {
        // Maintain rolling 150ms pre-roll while idle
        for (let i = 0; i < downsampled.length; i++) {
          this.preRoll.push(downsampled[i]);
        }
        if (this.preRoll.length > PRE_ROLL_SAMPLES) {
          this.preRoll.splice(0, this.preRoll.length - PRE_ROLL_SAMPLES);
        }
      }

      if (this.speechBuffer.length >= MAX_CHUNK_SAMPLES) {
        this.flushSpeech();
      }
    };

    this.source.connect(this.processor);
    this.processor.connect(this.audioCtx.destination);
  }

  private flushSpeech(): void {
    this.isSpeaking = false;
    if (this.speechBuffer.length < MIN_SPEECH_SAMPLES) {
      this.speechBuffer = [];
      return;
    }

    const samples = new Float32Array(this.speechBuffer);
    this.speechBuffer = [];

    if (computeRms(samples) < SPEECH_RMS_THRESHOLD * 0.6) {
      return;
    }

    const wavBlob = encodeWav(samples, TARGET_SAMPLE_RATE);
    this.options.onChunk(wavBlob);
  }

  stop(): void {
    this.flushSpeech();
    this.preRoll = [];
    this.processor?.disconnect();
    this.source?.disconnect();
    this.processor = null;
    this.source = null;

    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.options.onLevel?.(0);
  }
}
