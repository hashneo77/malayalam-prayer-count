export class WhisperWASMService {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private isRecording = false;
  private onChunkReady: ((audio: Float32Array) => void) | null = null;

  private readonly SAMPLE_RATE = 16000;
  private readonly CHUNK_DURATION = 5;
  private readonly CHUNK_SIZE = this.SAMPLE_RATE * this.CHUNK_DURATION;

  async startRecording(onChunk: (audio: Float32Array) => void): Promise<void> {
    this.onChunkReady = onChunk;

    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: this.SAMPLE_RATE,
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    this.audioContext = new AudioContext({ sampleRate: this.SAMPLE_RATE });
    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

    let collected = 0;
    let chunk = new Float32Array(this.CHUNK_SIZE);

    this.processor.onaudioprocess = (event) => {
      if (!this.isRecording) return;

      const input = event.inputBuffer.getChannelData(0);
      const remaining = this.CHUNK_SIZE - collected;

      if (input.length <= remaining) {
        chunk.set(input, collected);
        collected += input.length;
      } else {
        chunk.set(input.subarray(0, remaining), collected);
        collected += remaining;
      }

      if (collected >= this.CHUNK_SIZE) {
        this.onChunkReady?.(chunk.slice());
        chunk = new Float32Array(this.CHUNK_SIZE);
        collected = 0;
      }
    };

    source.connect(this.processor);
    this.processor.connect(this.audioContext.destination);
    this.isRecording = true;
  }

  stopRecording(): void {
    this.isRecording = false;

    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }
}

export class WhisperCloudService {
  private whisperWasm: WhisperWASMService;
  private apiEndpoint: string;

  constructor(apiEndpoint: string) {
    this.whisperWasm = new WhisperWASMService();
    this.apiEndpoint = apiEndpoint;
  }

  async startRecording(onTranscript: (text: string) => void): Promise<void> {
    await this.whisperWasm.startRecording(async (audioChunk) => {
      try {
        const wavBlob = this.float32ToWav(audioChunk);
        const formData = new FormData();
        formData.append('audio', wavBlob, 'chunk.wav');
        formData.append('language', 'ml');

        const response = await fetch(this.apiEndpoint, {
          method: 'POST',
          body: formData,
        });

        if (response.ok) {
          const result = await response.json();
          if (result.transcript) {
            onTranscript(result.transcript);
          }
        }
      } catch (error) {
        console.error('Whisper cloud transcription failed:', error);
      }
    });
  }

  stopRecording(): void {
    this.whisperWasm.stopRecording();
  }

  private float32ToWav(samples: Float32Array): Blob {
    const sampleRate = 16000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataLength = samples.length * 2;
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);

    const writeString = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeString(36, 'data');
    view.setUint32(40, dataLength, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }
}
