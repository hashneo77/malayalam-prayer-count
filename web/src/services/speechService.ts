import { auth } from '../config/firebase';

const FUNCTION_URL =
  'https://us-central1-malayalam-prayer-count.cloudfunctions.net/transcribeAudio';

export class CloudSpeechService {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private isRecording = false;
  private onTranscript: ((text: string, confidence: number) => void) | null = null;
  private onError: ((error: string) => void) | null = null;
  private onStatus: ((status: string) => void) | null = null;

  async startRecording(
    onTranscript: (text: string, confidence: number) => void,
    chunkDurationMs = 6000,
    onError?: (error: string) => void,
    onStatus?: (status: string) => void,
  ): Promise<void> {
    this.onTranscript = onTranscript;
    this.onError = onError ?? null;
    this.onStatus = onStatus ?? null;

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: 48000,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.isRecording = true;
    this.onStatus?.('Microphone active, recording...');
    this.recordNextChunk(chunkDurationMs);
  }

  private recordNextChunk(durationMs: number): void {
    if (!this.stream || !this.isRecording) return;

    const mimeType = this.getSupportedMimeType();
    const mediaRecorder = new MediaRecorder(this.stream, { mimeType });
    const chunks: Blob[] = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    mediaRecorder.onstop = async () => {
      if (chunks.length === 0 || !this.isRecording) return;

      const blob = new Blob(chunks, { type: mimeType });
      this.onStatus?.(`Sending ${(blob.size / 1024).toFixed(0)}KB audio for transcription...`);

      await this.sendForTranscription(blob);

      if (this.isRecording) {
        this.recordNextChunk(durationMs);
      }
    };

    mediaRecorder.start(durationMs);
    this.mediaRecorder = mediaRecorder;

    setTimeout(() => {
      if (mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
      }
    }, durationMs);
  }

  private getSupportedMimeType(): string {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return 'audio/webm';
  }

  private async sendForTranscription(audioBlob: Blob): Promise<void> {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        this.onError?.('Not authenticated');
        return;
      }

      const buffer = await audioBlob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);

      this.onStatus?.('Waiting for Google Speech-to-Text...');

      const response = await fetch(FUNCTION_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ audioBase64: base64 }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: response.statusText }));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();

      if (data.transcript) {
        this.onStatus?.(`Heard: "${data.transcript}" (${(data.confidence * 100).toFixed(0)}% confidence)`);
        this.onTranscript?.(data.transcript, data.confidence);
      } else {
        this.onStatus?.('No speech detected in this chunk, still listening...');
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Transcription failed:', msg, error);
      this.onError?.(msg);
      this.onStatus?.(`Error: ${msg}`);
    }
  }

  stopRecording(): void {
    this.isRecording = false;

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    }
    this.mediaRecorder = null;

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }
}
