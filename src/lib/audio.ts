/**
 * 16kHz Mono PCM -> WAV Chunk Recorder
 *
 * Avoids the MediaRecorder WebM timeslice bug where chunks after #0 lack
 * EBML container headers and fail to decode independently in Whisper.
 */

const TARGET_SAMPLE_RATE = 16000;
const CHUNK_DURATION_SEC = 2.5;
const CHUNK_SAMPLE_COUNT = TARGET_SAMPLE_RATE * CHUNK_DURATION_SEC; // 40,000 samples
const MIN_FLUSH_SAMPLES = TARGET_SAMPLE_RATE * 0.3; // 0.3s minimum on stop
const SILENCE_RMS_THRESHOLD = 0.005;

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
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate (sampleRate * 1ch * 2bytes)
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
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
  private buffer: number[] = [];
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
      },
    });

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.audioCtx = new AudioCtx({ sampleRate: TARGET_SAMPLE_RATE });
    const actualRate = this.audioCtx.sampleRate;

    this.source = this.audioCtx.createMediaStreamSource(this.stream);
    this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (event) => {
      const input = event.inputBuffer.getChannelData(0);
      const rms = computeRms(input);
      this.options.onLevel?.(Math.min(100, rms * 500));

      const downsampled = downsampleTo16k(input, actualRate);
      for (let i = 0; i < downsampled.length; i++) {
        this.buffer.push(downsampled[i]);
      }

      if (this.buffer.length >= CHUNK_SAMPLE_COUNT) {
        this.flushChunk();
      }
    };

    this.source.connect(this.processor);
    this.processor.connect(this.audioCtx.destination);
  }

  private flushChunk(isFinal = false): void {
    const minLen = isFinal ? MIN_FLUSH_SAMPLES : CHUNK_SAMPLE_COUNT;
    if (this.buffer.length < minLen) {
      if (isFinal) this.buffer = [];
      return;
    }

    const slice = isFinal
      ? this.buffer.splice(0, this.buffer.length)
      : this.buffer.splice(0, CHUNK_SAMPLE_COUNT);

    const floatSamples = new Float32Array(slice);
    // Skip sending pure silence to avoid Whisper hallucinations ("Thank you", etc.)
    if (computeRms(floatSamples) < SILENCE_RMS_THRESHOLD) {
      return;
    }

    const wavBlob = encodeWav(floatSamples, TARGET_SAMPLE_RATE);
    this.options.onChunk(wavBlob);
  }

  stop(): void {
    this.flushChunk(true);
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
